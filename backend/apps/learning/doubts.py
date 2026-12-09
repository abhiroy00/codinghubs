"""Private lesson questions, scoped instructor replies and immutable answer history."""
from django.db import IntegrityError, transaction
from django.db.models import Exists, F, OuterRef, Q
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
from .access import accessible_lesson
from .assessments import StrictInput
from .models import DoubtReply, LessonDoubt
from .views import PrivateLearningView


class DoubtInput(StrictInput):
    request_key = serializers.UUIDField()
    version = serializers.IntegerField(min_value=1)
    question = serializers.CharField(min_length=10, max_length=2000)


class DoubtAnswerInput(StrictInput):
    reply_version = serializers.IntegerField(min_value=0)
    answer = serializers.CharField(min_length=10, max_length=4000)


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
    return LessonDoubt.objects.filter(Exists(memberships))


def reviewer_name(user):
    return (user.get_full_name() or user.get_username()) if user else None


def doubt_payload(doubt, *, history=False):
    result = {
        'id': str(doubt.pk), 'concept': doubt.concept.slug, 'title': doubt.lesson_title,
        'concept_version': doubt.concept_version, 'is_current_version': doubt.concept_version == doubt.concept.version,
        'question': doubt.question, 'created_at': doubt.created_at, 'answer': doubt.answer,
        'answered_at': doubt.answered_at, 'answered_by': reviewer_name(doubt.answered_by), 'reply_version': doubt.reply_version,
    }
    if history:
        result['replies'] = [{'version': row.version, 'answer': row.answer,
                              'reviewer': reviewer_name(row.reviewer), 'created_at': row.created_at}
                             for row in doubt.replies.select_related('reviewer')]
    return result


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
            if existing.concept_id != concept.pk or existing.concept_version != values['version'] or existing.question != values['question']:
                return Response({'detail': 'This request key belongs to a different question.'}, status=409)
            return Response(doubt_payload(existing), status=200)
        if values['version'] != concept.version:
            return Response({'detail': 'This lesson was updated. Reopen it before asking.'}, status=409)
        try:
            with transaction.atomic():
                doubt = LessonDoubt.objects.create(user=request.user, concept=concept, concept_version=concept.version,
                    lesson_title=concept.published.get('title', concept.title), request_key=values['request_key'], question=values['question'])
        except IntegrityError:
            return Response({'detail': 'Another question was saved. Refresh your doubts before retrying.'}, status=409)
        return Response(doubt_payload(doubt), status=201)


class DoubtReviewPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return staff_can_review(request.user, write=request.method == 'POST') or is_educator(request.user)


class DoubtReviewQueueView(PrivateLearningView):
    permission_classes = [DoubtReviewPermission]

    def get(self, request):
        rows = reviewable_doubts(request.user).select_related('concept', 'answered_by', 'user')
        if status := request.query_params.get('status'):
            if status not in ('open', 'answered'):
                raise serializers.ValidationError({'status': 'Choose open or answered.'})
            rows = rows.filter(reply_version=0) if status == 'open' else rows.filter(reply_version__gt=0)
        page = PageNumberPagination()
        page.page_size = 25
        return page.get_paginated_response([{**doubt_payload(row), 'learner': row.user.get_username()}
                                           for row in page.paginate_queryset(rows, request)])


@transaction.atomic
def answer_doubt(user, pk, *, answer, expected_version):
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
    DoubtReply.objects.create(doubt=doubt, version=expected_version + 1, answer=answer, reviewer=user, created_at=now)
    doubt.refresh_from_db()
    return doubt


class DoubtDetailView(PrivateLearningView):
    permission_classes = [AuthenticatedLearner]

    def get(self, request, pk):
        own = LessonDoubt.objects.filter(user=request.user, pk=pk).select_related('concept', 'answered_by').first()
        if own:
            published_lesson(request.user, own.concept.slug)
            doubt = own
        else:
            doubt = get_object_or_404(reviewable_doubts(request.user).select_related('concept', 'answered_by'), pk=pk)
        return Response(doubt_payload(doubt, history=True))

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
