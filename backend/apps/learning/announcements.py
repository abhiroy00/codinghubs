"""Scoped LMS announcements sharing the existing learning notification inbox."""
from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from itertools import islice
from rest_framework import permissions, serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from apps.accounts.roles import is_educator
from apps.batches.models import Batch, BatchMembership
from apps.enrollments.access import eligible_enrollments
from apps.content.sanitize import plain_text, sanitize_html
from .doubts import reviewer_name, save_attachments
from .models import (AnnouncementRead, LearningAnnouncement, LearningCourse,
                    LearningNotification)
from .views import PrivateLearningView


class AnnouncementInput(serializers.Serializer):
    title = serializers.CharField(max_length=180, trim_whitespace=True)
    body = serializers.CharField(max_length=12000)
    audience = serializers.ChoiceField(choices=LearningAnnouncement.Audience.choices)
    course = serializers.SlugField(required=False, allow_blank=True, default='')
    batch = serializers.IntegerField(required=False, allow_null=True, default=None)
    expires_at = serializers.DateTimeField(required=False, allow_null=True, default=None)
    is_pinned = serializers.BooleanField(required=False, default=False)


def is_learning_admin(user):
    return bool(user.is_authenticated and user.is_active and user.is_staff and (
        user.is_superuser or user.has_perm('learning.manage_learningannouncement') or
        user.has_perm('learning.answer_lessondoubt')
    ))


def manager_scope(user):
    if is_learning_admin(user):
        return LearningAnnouncement.objects.all()
    if not is_educator(user):
        return LearningAnnouncement.objects.none()
    assigned_batch = Batch.objects.filter(trainer=user, is_active=True)
    assigned_course_ids = LearningCourse.objects.filter(commerce_course__batches__in=assigned_batch).values('pk')
    return LearningAnnouncement.objects.filter(
        Q(audience='batch', batch__in=assigned_batch) |
        Q(audience='course', course_id__in=assigned_course_ids)
    ).distinct()


def audience_target(user, values):
    audience = values['audience']
    course_slug = values['course']
    batch_id = values['batch']
    if audience == LearningAnnouncement.Audience.ALL:
        if not is_learning_admin(user):
            raise serializers.ValidationError({'audience': 'Only an administrator can announce to all students.'})
        if course_slug or batch_id:
            raise serializers.ValidationError({'audience': 'All-student announcements do not have a course or batch target.'})
        return None, None
    if audience == LearningAnnouncement.Audience.COURSE:
        if not course_slug or batch_id:
            raise serializers.ValidationError({'course': 'Choose one course and leave batch empty.'})
        course = get_object_or_404(LearningCourse.objects.filter(is_active=True, is_archived=False), slug=course_slug)
        if not is_learning_admin(user) and not Batch.objects.filter(
            trainer=user, is_active=True, course_id=course.commerce_course_id,
        ).exists():
            raise serializers.ValidationError({'course': 'You can only announce to a course you teach.'})
        return course, None
    if not batch_id or course_slug:
        raise serializers.ValidationError({'batch': 'Choose one batch and leave course empty.'})
    batch = get_object_or_404(Batch.objects.select_related('course'), pk=batch_id, is_active=True)
    if not is_learning_admin(user) and batch.trainer_id != user.pk:
        raise serializers.ValidationError({'batch': 'You can only announce to a batch you teach.'})
    return None, batch


def student_visible_rows(user):
    now = timezone.now()
    enrolled_course_ids = eligible_enrollments().filter(user=user).values('course_id')
    current_memberships = BatchMembership.objects.filter(
        Q(enrollment__user=user) & (Q(ends_at__isnull=True) | Q(ends_at__gt=now)) &
        Q(starts_at__lte=now) &
        (Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=now))
    ).values('batch_id')
    return LearningAnnouncement.objects.filter(
        published_at__lte=now,
    ).filter(Q(expires_at__isnull=True) | Q(expires_at__gt=now)).filter(
        Q(audience=LearningAnnouncement.Audience.ALL) |
        Q(audience=LearningAnnouncement.Audience.COURSE, course__commerce_course_id__in=enrolled_course_ids) |
        Q(audience=LearningAnnouncement.Audience.BATCH, batch_id__in=current_memberships)
    )


def announcement_payload(row, user):
    course = row.course or (getattr(row.batch.course, 'learning_course', None) if row.batch_id else None)
    return {
        'id': row.pk, 'title': row.title, 'body': sanitize_html(row.body),
        'author': reviewer_name(row.author), 'author_role': 'educator' if is_educator(row.author) else 'admin',
        'audience': row.audience, 'course': {'slug': course.slug, 'title': course.title} if course else None,
        'batch': {'id': row.batch_id, 'name': row.batch.name} if row.batch_id else None,
        'published_at': row.published_at, 'expires_at': row.expires_at, 'is_pinned': row.is_pinned,
        'created_at': row.created_at, 'is_read': bool(getattr(row, 'read_by_me', False)),
        'attachments': [{'id': item.pk, 'name': item.original_filename, 'size': item.file_size,
                         'url': f'/api/learning/discussion-attachments/{item.pk}/download/'}
                        for item in row.attachments.all()],
    }


class AnnouncementPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class AnnouncementOptionsView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if is_learning_admin(request.user):
            courses = LearningCourse.objects.filter(is_active=True, is_archived=False).order_by('title')
            batches = Batch.objects.filter(is_active=True).select_related('course').order_by('name')
        elif is_educator(request.user):
            batches = Batch.objects.filter(is_active=True, trainer=request.user).select_related('course').order_by('name')
            course_ids = batches.values_list('course__learning_course__pk', flat=True).distinct()
            courses = LearningCourse.objects.filter(pk__in=course_ids, is_active=True, is_archived=False).order_by('title')
        else:
            raise PermissionDenied('Only educators and administrators can manage announcements.')
        return Response({
            'courses': [{'slug': row.slug, 'title': row.title} for row in courses],
            'batches': [{'id': row.pk, 'name': row.name, 'course': row.course.name} for row in batches],
            'can_announce_to_all': is_learning_admin(request.user),
        })


class AnnouncementView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        if request.query_params.get('manage') == '1':
            rows = manager_scope(request.user)
        else:
            rows = student_visible_rows(request.user)
        query = request.query_params.get('q', '').strip()[:120]
        if query:
            rows = rows.filter(Q(title__icontains=query) | Q(body__icontains=query))
        rows = rows.select_related('author', 'course', 'batch__course').prefetch_related('attachments').annotate(
            read_by_me=Exists(AnnouncementRead.objects.filter(announcement_id=OuterRef('pk'), user=request.user)),
        ).order_by('-is_pinned', '-published_at', '-pk')
        pager = AnnouncementPagination()
        page = pager.paginate_queryset(rows, request)
        response = pager.get_paginated_response([announcement_payload(row, request.user) for row in page])
        response.data['unread_count'] = rows.filter(read_by_me=False).count()
        response.data['can_manage'] = is_learning_admin(request.user) or is_educator(request.user)
        return response

    @transaction.atomic
    def post(self, request):
        data = AnnouncementInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        body = sanitize_html(values['body'])
        if not plain_text(body):
            raise serializers.ValidationError({'body': 'Add announcement content.'})
        course, batch = audience_target(request.user, values)
        now = timezone.now()
        if values['expires_at'] and values['expires_at'] <= now:
            raise serializers.ValidationError({'expires_at': 'Expiry must be in the future.'})
        announcement = LearningAnnouncement.objects.create(
            title=values['title'], body=body, author=request.user, audience=values['audience'],
            course=course, batch=batch, published_at=now, expires_at=values['expires_at'],
            is_pinned=values['is_pinned'],
        )
        save_attachments(request.FILES.getlist('attachments'), announcement=announcement, uploader=request.user)
        audience_ids = announcement_recipients(announcement)
        recipient_iterator = iter(audience_ids.iterator(chunk_size=500))
        while recipients := list(islice(recipient_iterator, 500)):
            notices = [LearningNotification(
                recipient_id=user_id, actor=request.user, announcement=announcement,
                kind=LearningNotification.Kind.NEW_ANNOUNCEMENT,
            ) for user_id in recipients if user_id != request.user.pk]
            if notices:
                LearningNotification.objects.bulk_create(notices, ignore_conflicts=True, batch_size=500)
        return Response(announcement_payload(announcement, request.user), status=201)


def announcement_recipients(announcement):
    if announcement.audience == LearningAnnouncement.Audience.ALL:
        from django.contrib.auth import get_user_model
        return get_user_model().objects.filter(is_active=True, is_staff=False).exclude(
            groups__name='Educators',
        ).values_list('pk', flat=True).distinct()
    if announcement.audience == LearningAnnouncement.Audience.COURSE:
        return eligible_enrollments().filter(course_id=announcement.course.commerce_course_id).values_list('user_id', flat=True).distinct()
    now = timezone.now()
    return BatchMembership.objects.filter(
        batch=announcement.batch, starts_at__lte=now,
    ).filter(Q(ends_at__isnull=True) | Q(ends_at__gt=now)).filter(
        Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=now),
    ).values_list('enrollment__user_id', flat=True).distinct()


class AnnouncementDetailView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def visible(self, request, pk):
        visible = student_visible_rows(request.user)
        manager = manager_scope(request.user)
        return get_object_or_404(visible | manager, pk=pk)

    def get(self, request, pk):
        row = self.visible(request, pk)
        row = LearningAnnouncement.objects.select_related('author', 'course', 'batch__course').prefetch_related('attachments').annotate(
            read_by_me=Exists(AnnouncementRead.objects.filter(announcement_id=OuterRef('pk'), user=request.user)),
        ).get(pk=row.pk)
        return Response(announcement_payload(row, request.user))

    def post(self, request, pk):
        row = self.visible(request, pk)
        AnnouncementRead.objects.get_or_create(announcement=row, user=request.user)
        return Response(status=204)

    @transaction.atomic
    def patch(self, request, pk):
        row = get_object_or_404(manager_scope(request.user), pk=pk)
        fields = {}
        if 'title' in request.data:
            fields['title'] = serializers.CharField(max_length=180, trim_whitespace=True).run_validation(request.data['title'])
        if 'body' in request.data:
            body = sanitize_html(serializers.CharField(max_length=12000).run_validation(request.data['body']))
            if not plain_text(body):
                raise serializers.ValidationError({'body': 'Add announcement content.'})
            fields['body'] = body
        if 'is_pinned' in request.data:
            fields['is_pinned'] = serializers.BooleanField().run_validation(request.data['is_pinned'])
        if 'expires_at' in request.data:
            expiry = serializers.DateTimeField(allow_null=True).run_validation(request.data['expires_at'])
            if expiry and expiry <= timezone.now():
                raise serializers.ValidationError({'expires_at': 'Expiry must be in the future.'})
            fields['expires_at'] = expiry
        if 'published' in request.data:
            published = serializers.BooleanField().run_validation(request.data['published'])
            fields['published_at'] = timezone.now() if published else None
        for key, value in fields.items():
            setattr(row, key, value)
        row.full_clean()
        row.save()
        save_attachments(request.FILES.getlist('attachments'), announcement=row, uploader=request.user)
        return Response(announcement_payload(row, request.user))

    def delete(self, request, pk):
        row = get_object_or_404(manager_scope(request.user), pk=pk)
        row.published_at = None
        row.save(update_fields=['published_at', 'updated_at'])
        return Response(status=204)


class AnnouncementManagementSummaryView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        scope = manager_scope(request.user)
        if not (is_learning_admin(request.user) or is_educator(request.user)):
            return Response(status=403)
        visible = student_visible_rows(request.user)
        unread = visible.exclude(reads__user=request.user).count()
        return Response({'can_manage': True, 'unread_count': unread, 'managed_count': scope.count()})
