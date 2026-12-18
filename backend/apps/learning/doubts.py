"""Private lesson questions, scoped instructor replies and immutable answer history."""
from datetime import timedelta
from pathlib import Path
import re
from django.db import IntegrityError, transaction
from django.db.models import Count, Exists, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from apps.accounts.roles import is_educator
from apps.batches.models import BatchMembership
from apps.batches.views import during_session
from apps.content.sanitize import plain_text, sanitize_html
from apps.enrollments.access import eligible_enrollments
from .access import accessible_concepts, accessible_courses, accessible_lesson
from .assessments import StrictInput
from .models import (DISCUSSION_CATEGORIES, AnnouncementRead, Concept, DiscussionAttachment, DiscussionBookmark,
                     DiscussionFollow, DiscussionReport, DoubtMessage, DoubtMessageRevision, DoubtMessageVote,
                     DoubtReply, LearningAnnouncement, LearningCourse, LearningNotification, LessonDoubt, Module, VideoLesson, VideoNote)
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
    kind = serializers.ChoiceField(choices=LessonDoubt.Kind.choices, default=LessonDoubt.Kind.COMMUNITY)
    category = serializers.ChoiceField(choices=DISCUSSION_CATEGORIES, default='general')
    course_slug = serializers.SlugField(max_length=180, required=False, allow_blank=True, default='')
    module_slug = serializers.SlugField(max_length=180, required=False, allow_blank=True, default='')
    lesson_slug = serializers.SlugField(max_length=200, required=False, allow_blank=True, default='')
    video_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)


class DoubtAnswerInput(StrictInput):
    reply_version = serializers.IntegerField(min_value=0)
    answer = serializers.CharField(min_length=10, max_length=4000)


class DoubtFollowUpInput(StrictInput):
    body = serializers.CharField(min_length=3, max_length=4000)
    parent_id = serializers.IntegerField(required=False, allow_null=True)


class DoubtMessageEditInput(StrictInput):
    body = serializers.CharField(min_length=10, max_length=4000)
    reply_version = serializers.IntegerField(min_value=1)


class StudentMessageEditInput(StrictInput):
    body = serializers.CharField(min_length=3, max_length=4000)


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
        return LessonDoubt.objects.filter(deleted_at__isnull=True)
    if not is_educator(user):
        return LessonDoubt.objects.none()
    # These expressions are evaluated inside the BatchMembership subquery, so
    # explicitly reference the enclosing LessonDoubt row.
    course_id = Coalesce(
        OuterRef('course__commerce_course_id'),
        OuterRef('concept__chapter__module__course__commerce_course_id'),
    )
    memberships = BatchMembership.objects.filter(
        during_session(OuterRef('created_at')),
        Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=OuterRef('created_at')),
        batch__trainer=user,
        batch__course_id=course_id,
        enrollment__user_id=OuterRef('user_id'),
        enrollment__course_id=course_id,
    )
    return LessonDoubt.objects.filter(deleted_at__isnull=True).annotate(_assigned_to_educator=Exists(memberships)).filter(
        Q(_assigned_to_educator=True) | Q(course__isnull=True, concept__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC),
    )


def reviewer_name(user):
    return (user.get_full_name() or user.get_username()) if user else None


def doubt_status(doubt):
    if doubt.is_closed:
        return 'closed'
    if doubt.accepted_message_id:
        return 'solved'
    latest = doubt.messages.order_by('-created_at', '-pk').values_list('kind', flat=True).first()
    if latest:
        return 'open' if latest in (DoubtMessage.Kind.QUESTION, DoubtMessage.Kind.FOLLOW_UP) else 'answered'
    return 'answered' if doubt.reply_version else 'open'


def doubt_payload(doubt, *, history=False, viewer=None):
    course = doubt.course or getattr(getattr(getattr(doubt.concept, 'chapter', None), 'module', None), 'course', None)
    message_count = getattr(doubt, 'discussion_message_count', None)
    if message_count is None:
        message_count = doubt.messages.count()
    helpful_count = getattr(doubt, 'discussion_helpful_count', None)
    if helpful_count is None:
        helpful_count = DoubtMessageVote.objects.filter(message__doubt=doubt).count()
    last_activity = getattr(doubt, 'discussion_last_activity', None) or doubt.created_at
    result = {
        'id': str(doubt.pk), 'concept': doubt.concept.slug if doubt.concept_id else '', 'title': doubt.lesson_title,
        'question_title': doubt.title or doubt.question[:180], 'visibility': doubt.visibility,
        'kind': doubt.kind, 'category': doubt.category, 'author_name': reviewer_name(doubt.user),
        'author_role': 'educator' if is_educator(doubt.user) else 'student',
        'concept_version': doubt.concept_version, 'is_current_version': bool(doubt.concept_id and doubt.concept_version == doubt.concept.version),
        'question': sanitize_html(doubt.question), 'created_at': doubt.created_at, 'answer': sanitize_html(doubt.answer),
        'answered_at': doubt.answered_at, 'answered_by': reviewer_name(doubt.answered_by), 'reply_version': doubt.reply_version,
        'status': doubt_status(doubt), 'is_resolved': bool(doubt.accepted_message_id),
        'accepted_message_id': doubt.accepted_message_id,
        'is_pinned': (bool(doubt.discussion_is_pinned) if hasattr(doubt, 'discussion_is_pinned')
                      else doubt.messages.filter(is_pinned=True).exists()),
        'reply_count': max(0, message_count - 1), 'helpful_count': helpful_count, 'last_activity': last_activity,
        'can_reply': bool(viewer and (doubt.user_id == viewer.pk or doubt.visibility == LessonDoubt.Visibility.PUBLIC)),
        'can_manage_status': bool(history and viewer and (
            doubt.user_id == viewer.pk or reviewable_doubts(viewer, write=True).filter(pk=doubt.pk).exists()
        )),
        'can_delete': bool(history and viewer and (
            doubt.user_id == viewer.pk or reviewable_doubts(viewer, write=True).filter(pk=doubt.pk).exists()
        )),
        'is_following': bool(viewer and getattr(doubt, 'followed_by_me', False)),
        'is_bookmarked': bool(viewer and getattr(doubt, 'bookmarked_by_me', False)),
        'is_notebook_saved': bool(history and viewer and VideoNote.objects.filter(user=viewer, discussion=doubt, deleted_at__isnull=True).exists()),
        'course': {'slug': course.slug, 'title': course.title} if course else None,
        'module': ({'slug': module.slug, 'title': module.title} if (module := (doubt.module or (doubt.concept.chapter.module if doubt.concept_id else None))) else None),
        'video': {'id': doubt.video_id, 'title': doubt.video.title} if doubt.video_id else None,
    }
    if history:
        result['replies'] = [{'version': row.version, 'answer': sanitize_html(row.answer),
                              'reviewer': reviewer_name(row.reviewer), 'created_at': row.created_at}
                             for row in doubt.replies.select_related('reviewer')]
        first_message = doubt.messages.filter(kind=DoubtMessage.Kind.QUESTION).prefetch_related('attachments').first()
        result['attachments'] = [] if first_message is None else [
            {'id': row.pk, 'name': row.original_filename, 'size': row.file_size,
             'url': f'/api/learning/discussion-attachments/{row.pk}/download/'}
            for row in first_message.attachments.all()
        ]
    return result


def message_payload(message, viewer):
    return {
        'id': message.pk, 'doubt_id': str(message.doubt_id), 'kind': message.kind,
        'body': sanitize_html(message.body), 'author_id': message.author_id,
        'author_name': reviewer_name(message.author), 'author_role': 'educator' if message.kind in (
            DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE,
        ) else 'student',
        'created_at': message.created_at, 'updated_at': message.updated_at,
        'is_pinned': message.is_pinned, 'helpful_count': message.vote_count,
        'helpful_by_me': message.voted_by_me, 'can_edit': message.can_edit, 'can_delete': message.can_delete,
        'can_pin': message.can_pin, 'can_vote': message.can_vote,
        'parent_id': message.parent_id, 'is_deleted': message.is_deleted,
        'can_accept': message.can_accept, 'is_accepted': message.is_accepted,
        'edit_history': [{'body': sanitize_html(row.body), 'editor': reviewer_name(row.editor),
                          'created_at': row.created_at} for row in message.edit_history.all()],
        'attachments': [{'id': row.pk, 'name': row.original_filename, 'size': row.file_size,
                         'url': f'/api/learning/discussion-attachments/{row.pk}/download/'}
                        for row in message.attachments.all()],
    }


def serialized_messages(doubt, viewer):
    vote = DoubtMessageVote.objects.filter(message_id=OuterRef('pk'), user_id=viewer.pk)
    can_review = reviewable_doubts(viewer, write=True).filter(pk=doubt.pk).exists()
    can_vote = viewer.pk == doubt.user_id or doubt.visibility == LessonDoubt.Visibility.PUBLIC
    rows = doubt.messages.select_related('author', 'parent').prefetch_related('attachments', 'edit_history__editor').annotate(
        vote_count=Count('votes', distinct=True), voted_by_me=Exists(vote),
    ).order_by('created_at', 'pk')
    result = []
    can_accept = viewer.pk == doubt.user_id or can_review
    for row in rows:
        row.can_edit = ((row.author_id == viewer.pk and row.kind == DoubtMessage.Kind.FOLLOW_UP) or
                        (can_review and row.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)))
        row.can_delete = row.author_id == viewer.pk and row.kind == DoubtMessage.Kind.FOLLOW_UP
        row.can_pin = can_review and row.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
        row.can_accept = can_accept and row.author_id != viewer.pk and row.kind != DoubtMessage.Kind.QUESTION
        row.is_accepted = doubt.accepted_message_id == row.pk
        row.can_vote = can_vote and row.author_id != viewer.pk and row.kind != DoubtMessage.Kind.QUESTION
        result.append(message_payload(row, viewer))
    return result


def educator_ids_for_doubt(doubt):
    course = doubt.course or getattr(getattr(getattr(doubt.concept, 'chapter', None), 'module', None), 'course', None)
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


def notify_mentions(doubt, message, body):
    from django.contrib.auth import get_user_model
    names = set(re.findall(r'(?<![\w])@([A-Za-z0-9_.-]{1,150})', plain_text(body)))
    if not names:
        return
    User = get_user_model()
    recipient_ids = User.objects.filter(username__in=names, is_active=True).exclude(pk=message.author_id).values_list('pk', flat=True)
    rows = [LearningNotification(recipient_id=recipient_id, actor_id=message.author_id, doubt=doubt,
                                 message=message, kind=LearningNotification.Kind.MENTION)
            for recipient_id in recipient_ids]
    if rows:
        LearningNotification.objects.bulk_create(rows, ignore_conflicts=True)


def create_message(doubt, author, kind, body, *, parent=None):
    body = sanitize_html(body)
    if not plain_text(body).strip():
        raise serializers.ValidationError({'body': 'Add some discussion text.'})
    return DoubtMessage.objects.create(doubt=doubt, author=author, kind=kind, body=body, parent=parent)


def save_attachments(files, *, message=None, announcement=None, uploader):
    if len(files) > 5:
        raise serializers.ValidationError({'attachments': 'Attach no more than five files at a time.'})
    total = 0
    saved = []
    allowed = {'.pdf', '.png', '.jpg', '.jpeg', '.webp', '.txt', '.md', '.json', '.csv', '.zip', '.ipynb'}
    for upload in files:
        suffix = Path(upload.name).suffix.lower()
        total += upload.size
        if suffix not in allowed or upload.size > 10 * 1024 * 1024 or total > 25 * 1024 * 1024:
            raise serializers.ValidationError({'attachments': 'Use up to five PDF, image, text, JSON, CSV, notebook or ZIP files (10 MB each, 25 MB total).'})
        header = upload.read(16)
        upload.seek(0)
        signature_ok = (
            (suffix == '.pdf' and header.startswith(b'%PDF-')) or
            (suffix in ('.jpg', '.jpeg') and header.startswith(b'\xff\xd8\xff')) or
            (suffix == '.png' and header.startswith(b'\x89PNG\r\n\x1a\n')) or
            (suffix == '.webp' and header.startswith(b'RIFF') and header[8:12] == b'WEBP') or
            (suffix == '.zip' and header.startswith(b'PK\x03\x04')) or
            (suffix in ('.txt', '.md', '.json', '.csv', '.ipynb') and b'\x00' not in header)
        )
        if not signature_ok:
            raise serializers.ValidationError({'attachments': f'{upload.name} does not match its file type.'})
        saved.append(DiscussionAttachment.objects.create(
            message=message, announcement=announcement, uploaded_by=uploader, file=upload,
            original_filename=Path(upload.name).name[:255], file_size=upload.size,
            content_type=upload.content_type or 'application/octet-stream',
        ))
    return saved


def visible_doubt(user, pk):
    own = LessonDoubt.objects.filter(user=user, pk=pk, deleted_at__isnull=True).select_related('course', 'module', 'video', 'concept__chapter__module__course', 'answered_by', 'user').first()
    if own:
        if own.concept_id:
            published_lesson(user, own.concept.slug)
        return own
    staff_or_educator = reviewable_doubts(user).filter(pk=pk).select_related(
        'concept__chapter__module__course', 'answered_by', 'user',
    ).first()
    if staff_or_educator:
        return staff_or_educator
    public = LessonDoubt.objects.filter(pk=pk, deleted_at__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC).select_related(
        'course', 'concept__chapter__module__course', 'answered_by', 'user',
    ).first()
    if public:
        if public.concept_id:
            published_lesson(user, public.concept.slug)
        elif public.course_id and not eligible_enrollments().filter(
            user=user, course_id=public.course.commerce_course_id,
        ).exists():
            raise Http404
        return public
    return get_object_or_404(reviewable_doubts(user).select_related('course', 'module', 'video', 'concept__chapter__module__course', 'answered_by', 'user'), pk=pk)


class DoubtPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = 'page_size'
    max_page_size = 100


def filtered_doubts(request, rows):
    kind = request.query_params.get('kind', '').strip()
    if kind:
        if kind not in LessonDoubt.Kind.values:
            raise serializers.ValidationError({'kind': 'Choose community or course_doubt.'})
        rows = rows.filter(kind=kind)
    category = request.query_params.get('category', '').strip()
    if category:
        if category not in dict(DISCUSSION_CATEGORIES):
            raise serializers.ValidationError({'category': 'Choose a valid discussion category.'})
        rows = rows.filter(category=category)
    if request.query_params.get('mine') == 'true':
        rows = rows.filter(user=request.user)
    if request.query_params.get('followed') == 'true':
        rows = rows.filter(followers__user=request.user)
    if request.query_params.get('bookmarked') == 'true':
        rows = rows.filter(bookmarks__user=request.user)
    if status := request.query_params.get('status', '').strip():
        if status not in ('open', 'answered', 'solved', 'closed', 'unanswered'):
            raise serializers.ValidationError({'status': 'Choose open, answered, solved, closed or unanswered.'})
        latest_kind = Subquery(DoubtMessage.objects.filter(doubt_id=OuterRef('pk')).order_by('-created_at', '-pk').values('kind')[:1])
        rows = rows.annotate(latest_message_kind=latest_kind)
        if status in ('open', 'unanswered'):
            rows = rows.filter(Q(latest_message_kind__in=(DoubtMessage.Kind.QUESTION, DoubtMessage.Kind.FOLLOW_UP))
                               | Q(latest_message_kind__isnull=True, reply_version=0), is_closed=False)
        elif status == 'answered':
            rows = rows.filter(Q(latest_message_kind__in=(DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE))
                               | Q(latest_message_kind__isnull=True, reply_version__gt=0), accepted_message__isnull=True, is_closed=False)
        elif status == 'solved':
            rows = rows.filter(accepted_message__isnull=False)
        elif status == 'closed':
            rows = rows.filter(is_closed=True)
    course = request.query_params.get('course', '').strip()[:120]
    if course:
        rows = rows.filter(Q(course__slug=course) | Q(concept__chapter__module__course__slug=course))
    lesson = request.query_params.get('lesson', '').strip()[:120]
    if lesson:
        rows = rows.filter(concept__slug=lesson)
    module = request.query_params.get('module', '').strip()[:120]
    if module:
        rows = rows.filter(Q(module__slug=module) | Q(concept__chapter__module__slug=module))
    if video_id := request.query_params.get('video', '').strip():
        if not video_id.isdigit():
            raise serializers.ValidationError({'video': 'Choose a valid video lesson.'})
        rows = rows.filter(video_id=int(video_id))
    query = request.query_params.get('q', '').strip()[:120]
    if query:
        rows = rows.filter(Q(title__icontains=query) | Q(question__icontains=query) |
                           Q(messages__body__icontains=query) | Q(user__username__icontains=query) |
                           Q(user__first_name__icontains=query) | Q(user__last_name__icontains=query)).distinct()
    rows = rows.annotate(
        discussion_message_count=Count('messages', distinct=True),
        discussion_helpful_count=Count('messages__votes', distinct=True),
        discussion_last_activity=Max('messages__created_at'),
        followed_by_me=Exists(DiscussionFollow.objects.filter(doubt_id=OuterRef('pk'), user=request.user)),
        bookmarked_by_me=Exists(DiscussionBookmark.objects.filter(doubt_id=OuterRef('pk'), user=request.user)),
        discussion_is_pinned=Exists(DoubtMessage.objects.filter(doubt_id=OuterRef('pk'), is_pinned=True)),
    )
    ordering = request.query_params.get('sort', 'latest')
    if ordering not in ('latest', 'active', 'helpful', 'replies', 'unanswered'):
        raise serializers.ValidationError({'sort': 'Choose latest, active, helpful, replies, or unanswered.'})
    if ordering == 'helpful':
        return rows.order_by('-discussion_helpful_count', '-created_at', '-pk')
    if ordering == 'replies':
        return rows.order_by('-discussion_message_count', '-created_at', '-pk')
    if ordering == 'unanswered':
        return rows.filter(reply_version=0, accepted_message__isnull=True, is_closed=False).order_by('created_at', '-pk')
    if ordering == 'active':
        return rows.order_by('-discussion_last_activity', '-created_at', '-pk')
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
        rows = LessonDoubt.objects.filter(user=request.user, concept=concept, deleted_at__isnull=True).select_related('concept', 'answered_by')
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
        values['question'] = sanitize_html(values['question'])
        if len(plain_text(values['question'])) < 10:
            raise serializers.ValidationError({'question': 'Add at least 10 characters of readable detail.'})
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
        course = concept.chapter.module.course
        try:
            with transaction.atomic():
                doubt = LessonDoubt.objects.create(user=request.user, kind=LessonDoubt.Kind.COURSE_DOUBT,
                    course=course, category='general', concept=concept, concept_version=concept.version,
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
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        concepts = Concept.objects.filter(accessible_concepts(request.user), version__gt=0)
        enrolled_course_ids = eligible_enrollments().filter(user=request.user).values('course_id')
        courses = LearningCourse.objects.filter(commerce_course_id__in=enrolled_course_ids, is_archived=False)
        rows = LessonDoubt.objects.filter(deleted_at__isnull=True).filter(
            Q(concept__in=concepts) & Q(user=request.user) |
            Q(concept__in=concepts, visibility=LessonDoubt.Visibility.PUBLIC) |
            Q(course__in=courses, user=request.user) |
            Q(course__in=courses, visibility=LessonDoubt.Visibility.PUBLIC) |
            Q(course__isnull=True, concept__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC),
        ).select_related('course', 'module', 'video', 'concept__chapter__module__course', 'answered_by', 'user').distinct()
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
        values['question'] = sanitize_html(values['question'])
        if len(plain_text(values['question'])) < 10:
            raise serializers.ValidationError({'question': 'Add at least 10 characters of readable detail.'})
        kind = values['kind']
        course_slug = values['course_slug']
        lesson_slug = values['lesson_slug']
        module_slug = values['module_slug']
        video_id = values.get('video_id')
        if kind == LessonDoubt.Kind.COMMUNITY and (course_slug or module_slug or lesson_slug or video_id):
            raise serializers.ValidationError({'course_slug': 'Community discussions do not use course or lesson links.'})
        course, concept, module, video = None, None, None, None
        if kind == LessonDoubt.Kind.COURSE_DOUBT:
            selected_course = get_object_or_404(
                LearningCourse.objects.filter(is_active=True, is_archived=False), slug=course_slug,
            ) if course_slug else None
            if video_id:
                from .video_workspace import video_for_user
                video = video_for_user(request.user, video_id)
                course = video.course
                module = video.module
                if selected_course and course.pk != selected_course.pk:
                    raise serializers.ValidationError({'video_id': 'The selected video does not belong to this course.'})
            if lesson_slug:
                concept = published_lesson(request.user, lesson_slug)
                lesson_course = concept.chapter.module.course
                lesson_module = concept.chapter.module
                if video and video.course_id != lesson_course.pk:
                    raise serializers.ValidationError({'lesson_slug': 'The selected lesson and video belong to different courses.'})
                if video and video.module_id != lesson_module.pk:
                    raise serializers.ValidationError({'lesson_slug': 'The selected lesson and video belong to different modules.'})
                course = lesson_course
                module = lesson_module
                if selected_course and course.pk != selected_course.pk:
                    raise serializers.ValidationError({'lesson_slug': 'The selected lesson does not belong to this course.'})
            elif selected_course:
                course = selected_course
            else:
                raise serializers.ValidationError({'course_slug': 'Choose an enrolled course for a course doubt.'})
            if not course or not course.commerce_course_id or not eligible_enrollments().filter(
                user=request.user, course_id=course.commerce_course_id,
            ).exists():
                raise Http404
            if module_slug:
                selected_module = get_object_or_404(Module, slug=module_slug)
                if selected_module.course_id != course.pk:
                    raise serializers.ValidationError({'module_slug': 'The selected module does not belong to this course.'})
                if video and video.module_id != selected_module.pk:
                    raise serializers.ValidationError({'module_slug': 'The selected video does not belong to this module.'})
                if concept and concept.chapter.module_id != selected_module.pk:
                    raise serializers.ValidationError({'module_slug': 'The selected lesson does not belong to this module.'})
                module = selected_module
        existing = LessonDoubt.objects.filter(user=request.user, request_key=values['request_key']).select_related('answered_by').first()
        title = values['title'] or values['question'][:180]
        if existing:
            if (existing.kind != kind or existing.concept_id != getattr(concept, 'pk', None) or
                    existing.course_id != getattr(course, 'pk', None) or existing.module_id != getattr(module, 'pk', None) or existing.video_id != getattr(video, 'pk', None) or existing.category != values['category'] or
                    existing.question != values['question'] or (existing.title or existing.question[:180]) != title):
                return Response({'detail': 'This request key belongs to a different question.'}, status=409)
            return Response(doubt_payload(existing, viewer=request.user), status=200)
        try:
            with transaction.atomic():
                doubt = LessonDoubt.objects.create(
                    user=request.user, kind=kind, category=values['category'], course=course, module=module, concept=concept, video=video,
                    concept_version=concept.version if concept else 1,
                    lesson_title=concept.published.get('title', concept.title) if concept else (video.title if video else (module.title if module else (course.title if course else 'Community discussion'))),
                    request_key=values['request_key'], question=values['question'], title=title,
                    visibility=(LessonDoubt.Visibility.PUBLIC if kind == LessonDoubt.Kind.COMMUNITY
                                else LessonDoubt.Visibility.PRIVATE),
                )
        except IntegrityError:
            return Response({'detail': 'Another question was saved. Refresh your discussions before retrying.'}, status=409)
        message = create_message(doubt, request.user, DoubtMessage.Kind.QUESTION, values['question'])
        save_attachments(request.FILES.getlist('attachments'), message=message, uploader=request.user)
        notify_doubt(doubt, message, LearningNotification.Kind.NEW_DOUBT,
                     educator_ids_for_doubt(doubt) | set(doubt.followers.values_list('user_id', flat=True)))
        notify_mentions(doubt, message, message.body)
        return Response(doubt_payload(doubt, viewer=request.user), status=201)


class DiscussionOptionsView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def get(self, request):
        enrolled_ids = eligible_enrollments().filter(user=request.user).values('course_id')
        courses = LearningCourse.objects.filter(
            commerce_course_id__in=enrolled_ids, is_active=True, is_archived=False,
        ).order_by('title')
        course_rows = list(courses.values('id', 'slug', 'title'))
        lesson_map = {}
        module_rows = list(Module.objects.filter(course_id__in=[row['id'] for row in course_rows])
                           .order_by('course_id', 'number').values('id', 'slug', 'title', 'course_id'))
        modules_by_course = {}
        for module in module_rows:
            modules_by_course.setdefault(module['course_id'], []).append({
                'id': module['id'], 'slug': module['slug'], 'title': module['title'], 'lessons': [], 'videos': [],
            })
        module_map = {module['id']: module for modules in modules_by_course.values() for module in modules}
        video_rows = VideoLesson.objects.filter(course_id__in=[row['id'] for row in course_rows], is_published=True).select_related('module').order_by('course_id', 'position', 'pk')
        videos_by_course = {}
        for video in video_rows:
            item = {'id': video.pk, 'title': video.title, 'module_slug': video.module.slug if video.module_id else ''}
            videos_by_course.setdefault(video.course_id, []).append(item)
            if video.module_id in module_map:
                module_map[video.module_id]['videos'].append(item)
        concepts = Concept.objects.filter(
            chapter__module__course_id__in=[row['id'] for row in course_rows], version__gt=0,
        ).select_related('chapter__module').order_by('chapter__module__number', 'chapter__position', 'position', 'pk')
        for concept in concepts:
            lesson = {
                'slug': concept.slug, 'title': concept.published.get('title') or concept.title,
            }
            lesson_map.setdefault(concept.chapter.module.course_id, []).append(lesson)
            if concept.chapter.module_id in module_map:
                module_map[concept.chapter.module_id]['lessons'].append(lesson)
        return Response([{
            'slug': course['slug'], 'title': course['title'],
            'lessons': lesson_map.get(course['id'], []),
            'modules': modules_by_course.get(course['id'], []),
            'videos': videos_by_course.get(course['id'], []),
        } for course in course_rows])


class DiscussionFollowView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        DiscussionFollow.objects.get_or_create(doubt=doubt, user=request.user)
        return Response(doubt_payload(doubt, viewer=request.user))

    def delete(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        DiscussionFollow.objects.filter(doubt=doubt, user=request.user).delete()
        return Response(doubt_payload(doubt, viewer=request.user))


class DiscussionBookmarkView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        DiscussionBookmark.objects.get_or_create(doubt=doubt, user=request.user)
        return Response(doubt_payload(doubt, viewer=request.user))

    def delete(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        DiscussionBookmark.objects.filter(doubt=doubt, user=request.user).delete()
        return Response(doubt_payload(doubt, viewer=request.user))


class DiscussionReportInput(StrictInput):
    reason = serializers.ChoiceField(choices=[('spam', 'Spam'), ('abuse', 'Abusive content'),
        ('misinformation', 'Misleading information'), ('off_topic', 'Off-topic'), ('other', 'Other')])
    details = serializers.CharField(max_length=1000, allow_blank=True, required=False, default='')


class DiscussionReportView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        if doubt.user_id == request.user.pk:
            raise PermissionDenied('You cannot report your own discussion.')
        data = DiscussionReportInput(data=request.data)
        data.is_valid(raise_exception=True)
        report, created = DiscussionReport.objects.get_or_create(
            doubt=doubt, reporter=request.user,
            defaults={'reason': data.validated_data['reason'], 'details': data.validated_data['details']},
        )
        if not created:
            return Response({'detail': 'You have already reported this discussion.'}, status=409)
        return Response({'id': report.pk, 'status': report.status}, status=201)


class DoubtMessageAcceptView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt', 'author'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        can_manage = request.user.pk == doubt.user_id or reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists()
        if not can_manage:
            raise Http404
        if message.is_deleted or message.kind == DoubtMessage.Kind.QUESTION or message.author_id == request.user.pk:
            raise serializers.ValidationError({'message': 'Choose another participant’s reply as the accepted answer.'})
        doubt.accepted_message = message
        doubt.is_closed = False
        doubt.closed_at = None
        doubt.save(update_fields=['accepted_message', 'is_closed', 'closed_at'])
        recipient_id = message.author_id if request.user.pk == doubt.user_id else doubt.user_id
        if recipient_id:
            LearningNotification.objects.get_or_create(
                recipient_id=recipient_id, message=message,
                kind=LearningNotification.Kind.ACCEPTED_ANSWER,
                defaults={'actor': request.user, 'doubt': doubt},
            )
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk))

    def delete(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        if request.user.pk != doubt.user_id and not reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists():
            raise Http404
        if doubt.accepted_message_id == message.pk:
            doubt.accepted_message = None
            doubt.save(update_fields=['accepted_message'])
        return Response(status=204)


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
        response = pager.get_paginated_response([{**doubt_payload(row), 'learner': row.user.get_username()} for row in page])
        scope = reviewable_doubts(request.user)
        response.data['summary'] = {
            'total': scope.count(),
            'pending': scope.filter(accepted_message__isnull=True, is_closed=False).count(),
            'unanswered': scope.filter(reply_version=0, accepted_message__isnull=True, is_closed=False).count(),
            'resolved': scope.filter(accepted_message__isnull=False).count(),
            'active': scope.filter(messages__created_at__gte=timezone.now()-timedelta(days=7)).distinct().count(),
            'reported': DiscussionReport.objects.filter(doubt__in=scope, status=DiscussionReport.Status.PENDING).count(),
            'educator_replies': DoubtReply.objects.filter(doubt__in=scope).count(),
        }
        return response


class DiscussionReportReviewView(PrivateLearningView):
    permission_classes = [DoubtReviewPermission]

    def get(self, request):
        rows = DiscussionReport.objects.filter(doubt__in=reviewable_doubts(request.user)).select_related(
            'reporter', 'reviewed_by', 'doubt__user',
        ).order_by('status', '-created_at')
        pager = DoubtPagination()
        page = pager.paginate_queryset(rows, request)
        response = pager.get_paginated_response([{
            'id': row.pk, 'doubt_id': str(row.doubt_id), 'title': row.doubt.title or row.doubt.question[:180],
            'reporter': reviewer_name(row.reporter), 'reason': row.reason, 'details': row.details,
            'status': row.status, 'created_at': row.created_at,
        } for row in page])
        return response

    def patch(self, request, pk=None):
        if not (staff_can_review(request.user, write=True) or is_educator(request.user)):
            raise PermissionDenied
        row = get_object_or_404(DiscussionReport.objects.filter(
            doubt__in=reviewable_doubts(request.user, write=True), status=DiscussionReport.Status.PENDING,
        ), pk=pk)
        status = serializers.ChoiceField(choices=[DiscussionReport.Status.RESOLVED, DiscussionReport.Status.DISMISSED]).run_validation(request.data.get('status'))
        row.status = status
        row.reviewed_by = request.user
        row.reviewed_at = timezone.now()
        row.save(update_fields=['status', 'reviewed_by', 'reviewed_at'])
        return Response({'id': row.pk, 'status': row.status})


@transaction.atomic
def answer_doubt(user, pk, *, answer, expected_version, message=None):
    """Shared API/admin write path. Caller must have already validated text length."""
    answer = sanitize_html(answer)
    if len(plain_text(answer)) < 10:
        raise serializers.ValidationError({'answer': 'Add at least 10 characters of readable detail.'})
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
    notify_doubt(doubt, message, LearningNotification.Kind.EDUCATOR_REPLY,
                 {doubt.user_id} | set(doubt.followers.values_list('user_id', flat=True)))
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

    def patch(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        if request.user.pk != doubt.user_id and not reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists():
            raise Http404
        value = serializers.BooleanField().run_validation(request.data.get('is_closed'))
        doubt.is_closed = value
        doubt.closed_at = timezone.now() if value else None
        if not value:
            doubt.accepted_message = None
        doubt.save(update_fields=['is_closed', 'closed_at', 'accepted_message'])
        return Response(doubt_payload(doubt, history=True, viewer=request.user))

    @transaction.atomic
    def delete(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        can_delete = doubt.user_id == request.user.pk or reviewable_doubts(
            request.user, write=True,
        ).filter(pk=doubt.pk).exists()
        if not can_delete:
            raise Http404
        doubt.deleted_at = timezone.now()
        doubt.deleted_by = request.user
        doubt.save(update_fields=['deleted_at', 'deleted_by'])
        return Response(status=204)


class DoubtThreadMessagesView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_throttles(self):
        return [DoubtThrottle()] if self.request.method == 'POST' else super().get_throttles()

    def get(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        pager = DoubtPagination()
        rows = doubt.messages.select_related('author', 'parent').prefetch_related('attachments', 'edit_history__editor').annotate(
            vote_count=Count('votes', distinct=True),
            voted_by_me=Exists(DoubtMessageVote.objects.filter(message_id=OuterRef('pk'), user=request.user)),
        ).order_by('created_at', 'pk')
        page = pager.paginate_queryset(rows, request)
        can_review = reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists()
        can_accept = request.user.pk == doubt.user_id or can_review
        can_vote = doubt.visibility == LessonDoubt.Visibility.PUBLIC or request.user.pk == doubt.user_id
        for message in page:
            message.can_edit = ((message.author_id == request.user.pk and message.kind == DoubtMessage.Kind.FOLLOW_UP) or
                                (can_review and message.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)))
            message.can_delete = message.author_id == request.user.pk and message.kind == DoubtMessage.Kind.FOLLOW_UP
            message.can_pin = can_review and message.kind in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE)
            message.can_accept = can_accept and message.author_id != request.user.pk and message.kind != DoubtMessage.Kind.QUESTION
            message.is_accepted = doubt.accepted_message_id == message.pk
            message.can_vote = can_vote and message.author_id != request.user.pk and message.kind != DoubtMessage.Kind.QUESTION
        return pager.get_paginated_response([message_payload(row, request.user) for row in page])

    @transaction.atomic
    def post(self, request, pk):
        doubt = visible_doubt(request.user, pk)
        if doubt.visibility != LessonDoubt.Visibility.PUBLIC and doubt.user_id != request.user.pk:
            raise PermissionDenied('Only the learner who asked this private doubt can reply.')
        if doubt.is_closed:
            raise PermissionDenied('This discussion is closed. Reopen it before replying.')
        data = DoubtFollowUpInput(data=request.data)
        data.is_valid(raise_exception=True)
        parent = None
        if data.validated_data.get('parent_id'):
            parent = get_object_or_404(doubt.messages, pk=data.validated_data['parent_id'], is_deleted=False)
        message = create_message(doubt, request.user, DoubtMessage.Kind.FOLLOW_UP, data.validated_data['body'], parent=parent)
        recipients = educator_ids_for_doubt(doubt) | set(doubt.followers.values_list('user_id', flat=True)) | {doubt.user_id}
        if parent and parent.author_id:
            recipients.add(parent.author_id)
        notify_doubt(doubt, message, LearningNotification.Kind.STUDENT_FOLLOW_UP, recipients)
        notify_mentions(doubt, message, message.body)
        save_attachments(request.FILES.getlist('attachments'), message=message, uploader=request.user)
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk), status=201)


def message_payload_for_user(message_id, user, doubt_id):
    doubt = get_object_or_404(LessonDoubt.objects.select_related('concept__chapter__module__course'), pk=doubt_id)
    messages = serialized_messages(doubt, user)
    return next(row for row in messages if row['id'] == message_id)


class DoubtMessageDetailView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def patch(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt__concept__chapter__module__course', 'doubt__user', 'author'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        if message.is_deleted:
            raise Http404
        if message.author_id == request.user.pk and message.kind in (DoubtMessage.Kind.FOLLOW_UP,):
            data = StudentMessageEditInput(data=request.data)
            data.is_valid(raise_exception=True)
            body = sanitize_html(data.validated_data['body'])
            if not plain_text(body):
                raise serializers.ValidationError({'body': 'Add reply content.'})
            DoubtMessageRevision.objects.create(message=message, editor=request.user, body=message.body)
            message.body = body
            message.save(update_fields=['body', 'updated_at'])
            return Response(message_payload_for_user(message.pk, request.user, doubt.pk))
        if message.kind not in (DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE):
            raise PermissionDenied('Only educator answers can be edited.')
        data = DoubtMessageEditInput(data=request.data)
        data.is_valid(raise_exception=True)
        result = answer_doubt(request.user, message.doubt_id, answer=data.validated_data['body'],
                              expected_version=data.validated_data['reply_version'], message=message)
        if result is None:
            return Response({'detail': 'Another educator updated this answer. Refresh before editing.'}, status=409)
        return Response(message_payload_for_user(message.pk, request.user, message.doubt_id))

    def delete(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk)
        doubt = visible_doubt(request.user, message.doubt_id)
        can_remove = message.author_id == request.user.pk and message.kind == DoubtMessage.Kind.FOLLOW_UP
        can_remove |= reviewable_doubts(request.user, write=True).filter(pk=doubt.pk).exists() and message.kind in (
            DoubtMessage.Kind.EDUCATOR_REPLY, DoubtMessage.Kind.EDUCATOR_RESPONSE,
        )
        if not can_remove or doubt.accepted_message_id == message.pk or message.is_pinned:
            raise Http404
        if not message.is_deleted:
            DoubtMessageRevision.objects.create(message=message, editor=request.user, body=message.body)
            message.body = '[This reply was removed.]'
            message.is_deleted = True
            message.save(update_fields=['body', 'is_deleted', 'updated_at'])
        return Response(status=204)


class DoubtMessagePinView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def post(self, request, pk):
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk, is_deleted=False)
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
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk, is_deleted=False)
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
        message = get_object_or_404(DoubtMessage.objects.select_related('doubt'), pk=pk, is_deleted=False)
        doubt = visible_doubt(request.user, message.doubt_id)
        DoubtMessageVote.objects.filter(message=message, user=request.user).delete()
        return Response(message_payload_for_user(message.pk, request.user, doubt.pk))


class DoubtNotificationListView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def visible_rows(self, user):
        rows = LearningNotification.objects.filter(recipient=user).select_related(
            'actor', 'doubt__concept', 'doubt__course', 'message', 'announcement',
        )
        announcements = LearningAnnouncement.objects.none()
        from .announcements import is_learning_admin, manager_scope, student_visible_rows
        if staff_can_review(user) or is_learning_admin(user):
            discussions = reviewable_doubts(user)
            announcements = manager_scope(user)
        elif is_educator(user):
            discussions = reviewable_doubts(user)
            announcements = manager_scope(user)
        else:
            discussions = LessonDoubt.objects.filter(user=user, deleted_at__isnull=True).filter(
                Q(concept__in=Concept.objects.filter(accessible_concepts(user), version__gt=0)) |
                accessible_courses(user, 'course__') |
                Q(concept__isnull=True, course__isnull=True, visibility=LessonDoubt.Visibility.PUBLIC),
            )
            announcements = student_visible_rows(user)
        return rows.filter(Q(doubt_id__in=discussions.values('pk')) |
                           Q(announcement_id__in=announcements.values('pk'))).distinct()

    def get(self, request):
        rows = self.visible_rows(request.user)
        pager = DoubtPagination()
        page = pager.paginate_queryset(rows, request)
        response = pager.get_paginated_response([{
            'id': row.pk, 'kind': row.kind,
            'title': ((row.doubt.title or row.doubt.lesson_title) if row.doubt_id else row.announcement.title),
            'lesson': row.doubt.concept.slug if row.doubt_id and row.doubt.concept_id else '',
            'lesson_title': row.doubt.lesson_title if row.doubt_id else '',
            'doubt_id': str(row.doubt_id or ''), 'announcement_id': row.announcement_id,
            'message_id': row.message_id, 'actor': reviewer_name(row.actor),
            'created_at': row.created_at, 'read_at': row.read_at,
        } for row in page])
        response.data['unread_count'] = rows.filter(read_at__isnull=True).count()
        return response

    def post(self, request, notification_id):
        rows = self.visible_rows(request.user).filter(pk=notification_id)
        notification = get_object_or_404(rows)
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=['read_at'])
        if notification.announcement_id:
            AnnouncementRead.objects.get_or_create(announcement_id=notification.announcement_id,
                                                   user=request.user)
        return Response(status=204)


class DiscussionAttachmentDownloadView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        attachment = get_object_or_404(DiscussionAttachment.objects.select_related(
            'message__doubt__concept__chapter__module__course', 'announcement',
        ), pk=pk)
        if attachment.message_id:
            visible_doubt(request.user, attachment.message.doubt_id)
        else:
            from .announcements import is_learning_admin, manager_scope, student_visible_rows
            allowed = manager_scope(request.user) if (is_learning_admin(request.user) or is_educator(request.user)) else student_visible_rows(request.user)
            if not allowed.filter(pk=attachment.announcement_id).exists():
                raise Http404
        response = FileResponse(attachment.file.open('rb'), as_attachment=True,
                                filename=Path(attachment.original_filename).name)
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
