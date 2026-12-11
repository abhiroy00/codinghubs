"""Private lesson questions, scoped instructor replies and immutable answer history."""
from django.db import IntegrityError, transaction
from django.db.models import Count, Exists, F, OuterRef, Q, Subquery
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from apps.accounts.roles import is_educator
from apps.batches.models import BatchMembership
from apps.batches.views import during_session
from .access import accessible_concepts, accessible_lesson
from .assessments import StrictInput
from .models import Concept, DoubtMessage, DoubtMessageVote, DoubtReply, LearningNotification, LessonDoubt
from .views import PrivateLearningView


class DoubtInput(StrictInput):
    request_key = serializers.UUIDField()
    version = serializers.IntegerField(min_value=1)
    question = serializers.CharField(min_length=10, max_length=2000)
    title = serializers.CharField(max_length=180, required=False, allow_blank=True, default='', trim_whitespace=True)
    visibility = serializers.ChoiceField(choices=LessonDoubt.Visibility.choices, required=False, default=LessonDoubt.Visibility.PRIVATE)


class CommunityQuestionInput(StrictInput):
    request_key = serializers.UUIDField()
    question = serializers.CharField(min_length=10, max_length=2000)
    title = serializers.CharField(max_length=180, required=False, allow_blank=True, default='', trim_whitespace=True)


class DoubtAnswerInput(StrictInput):
    reply_version = serializers.IntegerField(min_value=0)
    answer = serializers.CharField(min_length=10, max_length=4000)


class DoubtFollowUpInput(StrictInput):
    body = serializers.CharField(min_length=3, max_length=4000)


class DoubtMessageEditInput(StrictInput):
    body = serializers.CharField(min_length=10, max_length=4000)
    reply_version = serializers.IntegerField(min_value=1)


class DoubtPinInput(StrictInput):
    is_pinned = serializers.BooleanField()


class DoubtThrottle(UserRateThrottle):
    scope = 'lesson_doubt'
    rate = '10/hour'


class DoubtAnswerThrottle(UserRateThrottle):
    scope = 'lesson_doubt_answer'
    rate = '100/hour'


def staff_can_review(user, *, write=False):
    if not (user.is_authenticated and user.is_active and user.is_staff):
        return False
    return user.has_perm('learning.answer_lessondoubt') or (not write and user.has_perm('learning.view_lessondoubt'))


def reviewable_doubts(user, *, write=False):
    if staff_can_review(user, write=write):
        return LessonDoubt.objects.all()
    if not is_educator(user):
        return LessonDoubt.objects.none()
    memberships = BatchMembership.objects.filter(
        during_session(OuterRef('created_at')),
        Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=OuterRef('created_at')),
        batch__trainer=user,
        batch__course_id=F('enrollment__course_id'),
        enrollment__user_id=OuterRef('user_id'),
        enrollment__course_id=OuterRef('concept__chapter__module__course__commerce_course_id'),
    )
    return LessonDoubt.objects.annotate(_assigned_to_educator=Exists(memberships)).filter(
        Q(_assigned_to_educator=True) | Q(concept__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC),
    )


def reviewer_name(user):
    return (user.get_full_name() or user.get_username()) if user else None


def doubt_status(doubt):
    latest = doubt.messages.order_by('-created_at', '-pk').values_list('kind', flat=True).first()
    if latest:
        return 'open' if latest in (DoubtMessage.Kind.QUESTION, DoubtMessage.Kind.FOLLOW_UP) else 'answered'
    return 'answered' if doubt.reply_version else 'open'


def doubt_payload(doubt, *, history=False, viewer=None):
    course = getattr(getattr(getattr(doubt.concept, 'chapter', None), 'module', None), 'course', None)
    result = {
        'id': str(doubt.pk), 'concept': doubt.concept.slug if doubt.concept_id else '', 'title': doubt.lesson_title,
        'question_title': doubt.title or doubt.question[:180], 'visibility': doubt.visibility,
        'concept_version': doubt.concept_version, 'is_current_version': bool(doubt.concept_id and doubt.concept_version == doubt.concept.version),
        'question': doubt.question, 'created_at': doubt.created_at, 'answer': doubt.answer,
        'answered_at': doubt.answered_at, 'answered_by': reviewer_name(doubt.answered_by), 'reply_version': doubt.reply_version,
        'status': doubt_status(doubt),
        'can_reply': bool(viewer and (doubt.user_id == viewer.pk or doubt.visibility == LessonDoubt.Visibility.PUBLIC)),
        'course': {'slug': course.slug, 'title': course.title} if course else None,
    }
    if history:
        result['replies'] = [{'version': row.version, 'answer': row.answer,
                              'reviewer': reviewer_name(row.reviewer), 'created_at': row.created_at}
                             for row in doubt.replies.select_related('reviewer')]
    return result


def message_payload(message, viewer):
    return {
        'id': message.pk, 'doubt_id': str(message.doubt_id), 'kind': message.kind,
        'body': message.body, 'author_id': message.author_id,
        'author_name': reviewer_name(message.author), 'author_role': 'educator' if message.kind in (
            DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE,
        ) else 'student',
        'created_at': message.created_at, 'updated_at': message.updated_at,
        'is_pinned': message.is_pinned, 'helpful_count': message.vote_count,
        'helpful_by_me': message.voted_by_me, 'can_edit': message.can_edit,
        'can_pin': message.can_pin, 'can_vote': message.can_vote,
    }


def serialized_messages(doubt, viewer):
    vote = DoubtMessageVote.objects.filter(message_id=OuterRef('pk'), user_id=viewer.pk)
    can_review = reviewable_doubts(viewer, write=True).filter(pk=doubt.pk).exists()
    can_vote = viewer.pk == doubt.user_id or doubt.visibility == LessonDoubt.Visibility.PUBLIC
    rows = doubt.messages.select_related('author').annotate(
        vote_count=Count('votes', distinct=True), voted_by_me=Exists(vote),
    ).order_by('created_at', 'pk')
    result = []
    for row in rows:
        row.can_edit = can_review and row.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
        row.can_pin = row.can_edit
        row.can_vote = can_vote and row.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
        result.append(message_payload(row, viewer))
    return result


def educator_ids_for_doubt(doubt):
    course = getattr(getattr(getattr(doubt.concept, 'chapter', None), 'module', None), 'course', None)
    commerce_course_id = course.commerce_course_id if course else None
    from apps.batches.models import BatchMembership
    from django.contrib.auth import get_user_model
    trainer_ids = BatchMembership.objects.filter(
        Q(ends_at__isnull=True) | Q(ends_at__gt=doubt.created_at),
        Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=doubt.created_at),
        batch__trainer__groups__name='Educators', starts_at__lte=doubt.created_at,
        batch__course_id=commerce_course_id, enrollment__user_id=doubt.user_id,
        enrollment__course_id=commerce_course_id,
    ).values_list('batch__trainer_id', flat=True).distinct() if commerce_course_id else ()
    ids = set(trainer_ids)
    User = get_user_model()
    if not commerce_course_id:
        ids.update(User.objects.filter(is_active=True, groups__name='Educators').values_list('pk', flat=True))
    for staff in User.objects.filter(is_active=True, is_staff=True).prefetch_related('user_permissions', 'groups__permissions'):
        if staff_can_review(staff, write=True):
            ids.add(staff.pk)
    ids.discard(doubt.user_id)
    return ids


def notify_doubt(doubt, message, kind, recipients):
    rows = [LearningNotification(recipient_id=recipient_id, actor_id=message.author_id,
                                 doubt=doubt, message=message, kind=kind)
            for recipient_id in set(recipients) if recipient_id != message.author_id]
    if rows:
        LearningNotification.objects.bulk_create(rows, ignore_conflicts=True)


def create_message(doubt, author, kind, body):
    return DoubtMessage.objects.create(doubt=doubt, author=author, kind=kind, body=body)


def visible_doubt(user, pk):
    own = LessonDoubt.objects.filter(user=user, pk=pk).select_related('concept__chapter__module__course', 'answered_by', 'user').first()
    if own:
        if own.concept_id:
            published_lesson(user, own.concept.slug)
        return own
    public = LessonDoubt.objects.filter(pk=pk, visibility=LessonDoubt.Visibility.PUBLIC).select_related(
        'concept__chapter__module__course', 'answered_by', 'user',
    ).first()
    if public:
        if public.concept_id:
            published_lesson(user, public.concept.slug)
        return public
    return get_object_or_404(reviewable_doubts(user).select_related('concept__chapter__module__course', 'answered_by', 'user'), pk=pk)


class DoubtPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = 'page_size'
    max_page_size = 100


def filtered_doubts(request, rows):
    if status := request.query_params.get('status', '').strip():
        if status not in ('open', 'answered'):
            raise serializers.ValidationError({'status': 'Choose open or answered.'})
        latest_kind = Subquery(DoubtMessage.objects.filter(doubt_id=OuterRef('pk')).order_by('-created_at', '-pk').values('kind')[:1])
        rows = rows.annotate(latest_message_kind=latest_kind)
        if status == 'open':
            rows = rows.filter(Q(latest_message_kind__in=(DoubtMessage.Kind.QUESTION, DoubtMessage.Kind.FOLLOW_UP))
                               | Q(latest_message_kind__isnull=True, reply_version=0))
        else:
            rows = rows.filter(Q(latest_message_kind__in=(DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE))
                               | Q(latest_message_kind__isnull=True, reply_version__gt=0))
    for parameter, field in (('course', 'concept__chapter__module__course__slug'), ('lesson', 'concept__slug')):
        value = request.query_params.get(parameter, '').strip()[:120]
        if value:
            rows = rows.filter(**{field: value})
    query = request.query_params.get('q', '').strip()[:120]
    if query:
        rows = rows.filter(Q(title__icontains=query) | Q(question__icontains=query) | Q(messages__body__icontains=query)).distinct()
    return rows.order_by('-created_at', '-pk')


def published_lesson(user, slug, *, lock=False):
    concept = accessible_lesson(user, slug, lock=lock)
    if not concept.version:
        raise Http404
    return concept


class AuthenticatedLearner(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_active


class LessonDoubtsView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def get(self, request, slug):
        concept = published_lesson(request.user, slug)
        rows = LessonDoubt.objects.filter(user=request.user, concept=concept).select_related('concept', 'answered_by')
        page = PageNumberPagination()
        page.page_size = 10
        return page.get_paginated_response([doubt_payload(row) for row in page.paginate_queryset(rows, request)])

    def get_throttles(self):
        return [DoubtThrottle()] if self.request.method == 'POST' else super().get_throttles()

    @transaction.atomic
    def post(self, request, slug):
        data = DoubtInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        concept = published_lesson(request.user, slug, lock=True)
        existing = LessonDoubt.objects.filter(user=request.user, request_key=values['request_key']).select_related('concept', 'answered_by').first()
        if existing:
            title = values['title'] or values['question'][:180]
            if (existing.concept_id != concept.pk or existing.concept_version != values['version'] or
                    existing.question != values['question'] or (existing.title or existing.question[:180]) != title or
                    existing.visibility != values['visibility']):
                return Response({'detail': 'This request key belongs to a different question.'}, status=409)
            return Response(doubt_payload(existing, viewer=request.user), status=200)
        if values['version'] != concept.version:
            return Response({'detail': 'This lesson was updated. Reopen it before asking.'}, status=409)
        try:
            with transaction.atomic():
                doubt = LessonDoubt.objects.create(user=request.user, concept=concept, concept_version=concept.version,
                    lesson_title=concept.published.get('title', concept.title), request_key=values['request_key'], question=values['question'],
                    title=values['title'] or values['question'][:180], visibility=values['visibility'])
        except IntegrityError:
            return Response({'detail': 'Another question was saved. Refresh your doubts before retrying.'}, status=409)
        message = create_message(doubt, request.user, DoubtMessage.Kind.QUESTION, values['question'])
        notify_doubt(doubt, message, LearningNotification.Kind.NEW_DOUBT, educator_ids_for_doubt(doubt))
        return Response(doubt_payload(doubt, viewer=request.user), status=201)


class DiscussionsView(PrivateLearningView):
    """Private lesson doubts plus public community questions visible to signed-in learners."""
    permission_classes = [AuthenticatedLearner]

    def get(self, request):
        concepts = Concept.objects.filter(accessible_concepts(request.user), version__gt=0)
        rows = LessonDoubt.objects.filter(
            Q(concept__in=concepts) & Q(user=request.user) |
            Q(concept__in=concepts, visibility=LessonDoubt.Visibility.PUBLIC) |
            Q(concept__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC),
        ).select_related('concept__chapter__module__course', 'answered_by', 'user').distinct()
        rows = filtered_doubts(request, rows)
        pager = DoubtPagination()
        page = pager.paginate_queryset(rows, request)
        return pager.get_paginated_response([doubt_payload(row, viewer=request.user) for row in page])

    def get_throttles(self):
        return [DoubtThrottle()] if self.request.method == 'POST' else super().get_throttles()

    @transaction.atomic
    def post(self, request):
        data = CommunityQuestionInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        existing = LessonDoubt.objects.filter(user=request.user, request_key=values['request_key']).select_related('answered_by').first()
        title = values['title'] or values['question'][:180]
        if existing:
            if existing.concept_id is not None or existing.question != values['question'] or (existing.title or existing.question[:180]) != title:
                return Response({'detail': 'This request key belongs to a different question.'}, status=409)
            return Response(doubt_payload(existing, viewer=request.user), status=200)
        try:
            with transaction.atomic():
                doubt = LessonDoubt.objects.create(
                    user=request.user, concept=None, concept_version=1, lesson_title='Community discussion',
                    request_key=values['request_key'], question=values['question'], title=title,
                    visibility=LessonDoubt.Visibility.PUBLIC,
                )
        except IntegrityError:
            return Response({'detail': 'Another question was saved. Refresh your discussions before retrying.'}, status=409)
        message = create_message(doubt, request.user, DoubtMessage.Kind.QUESTION, values['question'])
        notify_doubt(doubt, message, LearningNotification.Kind.NEW_DOUBT, educator_ids_for_doubt(doubt))
        return Response(doubt_payload(doubt, viewer=request.user), status=201)


class DoubtReviewPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return staff_can_review(request.user, write=request.method == 'POST') or is_educator(request.user)


class DoubtReviewQueueView(PrivateLearningView):
    permission_classes = [DoubtReviewPermission]

    def get(self, request):
        rows = filtered_doubts(request, reviewable_doubts(request.user).select_related(
            'concept__chapter__module__course', 'answered_by', 'user',
        ))
        pager = DoubtPagination()
        page = pager.paginate_queryset(rows, request)
        return pager.get_paginated_response([{**doubt_payload(row), 'learner': row.user.get_username()} for row in page])


@transaction.atomic
def answer_doubt(user, pk, *, answer, expected_version, message=None):
    """Shared API/admin write path. Caller must have already validated text length."""
    doubt = get_object_or_404(reviewable_doubts(user, write=True).select_for_update(of=('self',)), pk=pk)
    if doubt.user_id == user.pk:
        raise PermissionDenied('You cannot answer your own question as an educator.')
    if doubt.reply_version != expected_version:
        return None
    now = timezone.now()
    changed = LessonDoubt.objects.filter(pk=pk, reply_version=expected_version).update(
        answer=answer, answered_by=user, answered_at=now, reply_version=expected_version + 1)
    if not changed:
        return None
    if message is None:
        kind = DoubtMessage.Kind.EDUCATOR_REPLY if not doubt.messages.filter(
            kind__in=(DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE),
        ).exists() else DoubtMessage.Kind.EDUCATOR_RESPONSE
        message = create_message(doubt, user, kind, answer)
    else:
        message.body = answer
        message.save(update_fields=['body', 'updated_at'])
    DoubtReply.objects.create(doubt=doubt, message=message, version=expected_version + 1,
                              answer=answer, reviewer=user, created_at=now)
    doubt.refresh_from_db()
    notify_doubt(doubt, message, LearningNotification.Kind.EDUCATOR_REPLY, [doubt.user_id])
    return doubt


class DoubtDetailView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def get(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        return Response(doubt_payload(doubt, history=True, viewer=request.user))

    def get_throttles(self):
        return [DoubtAnswerThrottle()] if self.request.method == 'POST' else super().get_throttles()

    def post(self, request, pk):
        if not (staff_can_review(request.user, write=True) or is_educator(request.user)):
            raise PermissionDenied
        data = DoubtAnswerInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        doubt = answer_doubt(request.user, pk, answer=values['answer'], expected_version=values['reply_version'])
        if doubt is None:
            return Response({'detail': 'Another educator updated this reply. Refresh before answering.'}, status=409)
        return Response(doubt_payload(doubt, history=True))


class DoubtThreadMessagesView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def get_throttles(self):
        return [DoubtThrottle()] if self.request.method == 'POST' else super().get_throttles()

    def get(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        pager = DoubtPagination()
        rows = doubt.messages.select_related('author').annotate(
            vote_count=Count('votes', distinct=True),
            voted_by_me=Exists(DoubtMessageVote.objects.filter(message_id=OuterRef('pk'), user=request.user)),
        ).order_by('created_at', 'pk')
        page = pager.paginate_queryset(rows, request)
        can_review = reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists()
        can_vote = request.user.pk == doubt.user_id or doubt.visibility == LessonDoubt.Visibility.PUBLIC
        for message in page:
            message.can_edit = can_review and message.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
            message.can_pin = message.can_edit
            message.can_vote = can_vote and message.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
        return pager.get_paginated_response([message_payload(row, request.user) for row in page])

    def post(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        if doubt.visibility != LessonDoubt.Visibility.PUBLIC and doubt.user_id != request.user.pk:
            raise PermissionDenied('Only the learner who asked this private doubt can reply.')
        data = DoubtFollowUpInput(data=request.data)
        data.is_valid(raise_exception=True)
        message = create_message(doubt, request.user, DoubtMessage.Kind.FOLLOW_UP, data.validated_data['body'])
        notify_doubt(doubt, message, LearningNotification.Kind.STUDENT_FOLLOW_UP,
                     educator_ids_for_doubt(doubt) | {doubt.user_id})
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk), status=201)


def message_payload_for_user(message_id, user, doubt_id):
    doubt = get_object_or_404(LessonDoubt.objects.select_related('concept__chapter__module__course'), pk=doubt_id)
    messages = serialized_messages(doubt, user)
    return next(row for row in messages if row['id'] == message_id)


class DoubtMessageDetailView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def patch(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt__concept__chapter__module__course', 'doubt__user', 'author'), pk=pk)
        visible_doubt(request.user, message.doubt_id)
        if message.kind not in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE):
            raise PermissionDenied('Only educator answers can be edited.')
        data = DoubtMessageEditInput(data=request.data)
        data.is_valid(raise_exception=True)
        result = answer_doubt(request.user, message.doubt_id, answer=data.validated_data['body'],
                              expected_version=data.validated_data['reply_version'], message=message)
        if result is None:
            return Response({'detail': 'Another educator updated this answer. Refresh before editing.'}, status=409)
        return Response(message_payload_for_user(message.pk, request.user, message.doubt_id))


class DoubtMessagePinView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk)
        if message.kind not in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE):
            raise serializers.ValidationError({'message': 'Only official educator answers can be pinned.'})
        if not reviewable_doubts(request.user, write=True).filter(pk=message.doubt_id).exists():
            raise Http404
        data = DoubtPinInput(data=request.data)
        data.is_valid(raise_exception=True)
        DoubtMessage.objects.filter(pk=message.pk).update(is_pinned=data.validated_data['is_pinned'])
        return Response(message_payload_for_user(message.pk, request.user, message.doubt_id))


class DoubtMessageVoteView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        if message.kind not in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE):
            raise serializers.ValidationError({'message': 'Only educator answers can receive helpful votes.'})
        if not (doubt.visibility == LessonDoubt.Visibility.PUBLIC or doubt.user_id == request.user.pk):
            raise Http404
        if message.author_id == request.user.pk:
            raise PermissionDenied('You cannot vote for your own answer.')
        DoubtMessageVote.objects.get_or_create(message=message, user=request.user)
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk))

    def delete(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        DoubtMessageVote.objects.filter(message=message, user=request.user).delete()
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk))


class DoubtNotificationListView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def visible_rows(self, user):
        rows = LearningNotification.objects.filter(recipient=user).select_related('actor', 'doubt__concept', 'message')
        if staff_can_review(user):
            return rows.filter(doubt_id__in=reviewable_doubts(user).values('pk'))
        if is_educator(user):
            return rows.filter(doubt_id__in=reviewable_doubts(user).values('pk'))
        return rows.filter(doubt__user=user).filter(
            Q(doubt__concept__in=Concept.objects.filter(accessible_concepts(user), version__gt=0)) |
            Q(doubt__concept__isnull=True, doubt__visibility=LessonDoubt.Visibility.PUBLIC),
        )

    def get(self, request):
        rows = self.visible_rows(request.user)
        pager = DoubtPagination()
        page = pager.paginate_queryset(rows, request)
        response = pager.get_paginated_response([{
            'id': row.pk, 'kind': row.kind, 'title': row.doubt.title or row.doubt.lesson_title,
            'lesson': row.doubt.concept.slug if row.doubt.concept_id else '', 'lesson_title': row.doubt.lesson_title,
            'doubt_id': str(row.doubt_id), 'message_id': row.message_id,
            'actor': reviewer_name(row.actor), 'created_at': row.created_at, 'read_at': row.read_at,
        } for row in page])
        response.data['unread_count'] = rows.filter(read_at__isnull=True).count()
        return response

    def post(self, request, notification_id):
        rows = self.visible_rows(request.user).filter(pk=notification_id)
        notification = get_object_or_404(rows)
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=['read_at'])
        return Response(status=204)
