"""Admin panel API for video series: courses, their ordered videos, and publishing.

Learners see published videos of a live course in the web portal and the mobile app through the same series API.
"""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.conf import settings
from django.db import transaction
from django.db.models import Count, IntegerField, Max, OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog
from .models import LearningCourse, Module, VideoLesson
from .publishing import can_publish_courses, content_ready, with_readiness
from .video_series import parse_duration, youtube_id


class SeriesPermission(permissions.BasePermission):
    """Active staff with the model permission for the action; superusers pass every check."""

    ACTION = {'GET': 'view', 'HEAD': 'view', 'OPTIONS': 'view', 'POST': 'add', 'PATCH': 'change', 'PUT': 'change', 'DELETE': 'delete'}

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.is_active and user.is_staff):
            return False
        model = getattr(view, 'permission_model', 'videolesson')
        return user.has_perm(f'learning.{getattr(view, "permission_action", None) or self.ACTION.get(request.method, "change")}_{model}')


def video_data(video):
    return {'id': video.pk, 'position': video.position, 'title': video.title, 'summary': video.summary,
            'youtube_id': video.youtube_id, 'duration_seconds': video.duration_seconds, 'is_published': video.is_published,
            'module_id': video.module_id,
            'module_title': video.module.title if video.module_id else None,
            'learners': getattr(video, 'learners', 0)}


def blockers(course):
    found = []
    if not content_ready(course):
        found.append('Publish at least one video.' if not (course.lesson_count or course.has_empty_module)
                     else 'Every module needs published lessons, and every lesson must be published.')
    if course.requires_enrollment and not course.commerce_course_id:
        found.append('A paid course needs its commerce course mapped in Django admin.')
    return found


def go_live_if_ready(course_id, user):
    """A free course with nothing blocking it goes live as soon as it has a published video, so staff need no extra step.

    Paid courses (requires_enrollment) keep the explicit Publish course step.
    """
    if not can_publish_courses(user):
        return False
    get_object_or_404(LearningCourse.objects.select_for_update(), pk=course_id)
    course = courses().get(pk=course_id)
    if course.is_active or course.requires_enrollment or blockers(course):
        return False
    course.is_active = True
    course.save(update_fields=['is_active'])
    AuditLog.record(user, 'learning.series_published', course, {'automatic': True})
    return True


def course_data(course, user=None):
    data = {
        'id': course.pk, 'slug': course.slug, 'title': course.title, 'category': course.category, 'summary': course.summary,
        'level': course.level, 'is_active': course.is_active, 'is_archived': course.is_archived,
        'requires_enrollment': course.requires_enrollment,
        'commerce_course': course.commerce_course.name if course.commerce_course_id else None,
        'cover_url': f'{settings.MEDIA_URL}{course.cover_key}' if course.cover_key else None,
        'cover_small_url': f'{settings.MEDIA_URL}{course.cover_small_key}' if course.cover_small_key else None,
        'videos_total': course.videos_total, 'videos_published': course.video_count,
        'lessons_total': course.lesson_count, 'lessons_published': course.published_count,
        'publish_blockers': blockers(course),
        'cover_youtube_id': course.cover_youtube_id, 'runtime_seconds': course.runtime_seconds,
    }
    if user is not None:
        data['can_publish'] = can_publish_courses(user)
        data['can_delete'] = user.has_perm('learning.delete_learningcourse')
        data['can_restore'] = user.has_perm('learning.change_learningcourse')
    return data


def courses():
    # Subqueries, not joins, so these values are not multiplied by the lesson counts in with_readiness.
    ordered = VideoLesson.objects.filter(course=OuterRef('pk')).order_by('position', 'pk')
    visible = VideoLesson.objects.filter(course=OuterRef('pk'), is_published=True).order_by().values('course')
    return with_readiness(LearningCourse.objects.select_related('commerce_course')).annotate(
        videos_total=Count('videos', distinct=True),
        cover_youtube_id=Subquery(ordered.values('youtube_id')[:1]),
        runtime_seconds=Coalesce(Subquery(visible.annotate(total=Sum('duration_seconds')).values('total')[:1],
                                          output_field=IntegerField()), 0),
    )


class NewCourseInput(serializers.Serializer):
    title = serializers.CharField(max_length=180)
    category = serializers.CharField(max_length=100)
    summary = serializers.CharField(max_length=2000)
    level = serializers.ChoiceField(choices=['beginner', 'intermediate', 'advanced'], default='beginner')

    def validate_title(self, value):
        if LearningCourse.objects.filter(title__iexact=value).exists():
            raise serializers.ValidationError('A course with this name already exists.')
        return value


class SeriesListView(APIView):
    permission_classes = [SeriesPermission]

    @property
    def permission_model(self):
        return 'learningcourse'

    def get(self, request):
        archived = request.query_params.get('archived') == '1'
        rows = courses().filter(is_archived=archived).order_by('position', 'title', 'pk')
        if q := request.query_params.get('q', '').strip()[:100]:
            rows = rows.filter(Q(title__icontains=q) | Q(slug__icontains=q) | Q(category__icontains=q))
        return Response([course_data(course, request.user) for course in rows])

    def post(self, request):
        data = NewCourseInput(data=request.data)
        data.is_valid(raise_exception=True)
        base = slugify(data.validated_data['title'])[:50] or 'series'
        slug, n = base, 2
        while LearningCourse.objects.filter(slug=slug).exists():
            slug, n = f'{base}-{n}', n + 1
        # New courses start offline and free; access and pricing stay a separate, deliberate step.
        course = LearningCourse.objects.create(slug=slug, is_active=False, requires_enrollment=False, **data.validated_data)
        AuditLog.record(request.user, 'learning.series_created', course, {'title': course.title})
        return Response(course_data(courses().get(pk=course.pk), request.user), status=status.HTTP_201_CREATED)


class SeriesArchiveView(APIView):
    """Hide a series from learners and the active admin list without deleting learner history."""
    permission_classes = [SeriesPermission]
    permission_model = 'learningcourse'
    permission_action = 'delete'

    def delete(self, request, pk):
        with transaction.atomic():
            course = get_object_or_404(LearningCourse.objects.select_for_update(), pk=pk)
            if not course.is_archived:
                course.is_archived = True
                course.is_active = False
                course.save(update_fields=['is_archived', 'is_active'])
                AuditLog.record(request.user, 'learning.series_archived', course, {'title': course.title})
        return Response(status=status.HTTP_204_NO_CONTENT)


class SeriesRestoreView(APIView):
    """Restore an archived series offline; staff can explicitly publish it again."""
    permission_classes = [SeriesPermission]
    permission_model = 'learningcourse'
    permission_action = 'change'

    def post(self, request, pk):
        with transaction.atomic():
            course = get_object_or_404(LearningCourse.objects.select_for_update(), pk=pk, is_archived=True)
            course.is_archived = False
            course.is_active = False
            course.save(update_fields=['is_archived', 'is_active'])
            AuditLog.record(request.user, 'learning.series_restored', course, {'title': course.title})
        return Response(course_data(courses().get(pk=pk), request.user))


class VideoInput(serializers.Serializer):
    title = serializers.CharField(max_length=180)
    summary = serializers.CharField(max_length=2000, allow_blank=True, required=False, default='')
    youtube = serializers.CharField(max_length=300)
    duration = serializers.CharField(max_length=12)
    module_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    is_published = serializers.BooleanField(required=False, default=False)

    def validate_youtube(self, value):
        try:
            return youtube_id(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages[0]) from None

    def validate_duration(self, value):
        try:
            return parse_duration(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages[0]) from None


def videos_of(course):
    return course.videos.select_related('module').annotate(learners=Count('progress', distinct=True)).order_by('position', 'pk')


class SeriesDetailView(APIView):
    """GET the course with all videos; POST adds a video at the end of the series."""
    permission_classes = [SeriesPermission]

    def get(self, request, pk):
        course = get_object_or_404(courses(), pk=pk)
        modules = list(course.modules.order_by('number', 'pk').values('id', 'number', 'title'))
        return Response({**course_data(course, request.user), 'modules': modules, 'videos': [video_data(v) for v in videos_of(course)]})

    def post(self, request, pk):
        course = get_object_or_404(LearningCourse, pk=pk)
        data = VideoInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        module = None
        if values.get('module_id') is not None:
            module = get_object_or_404(Module, pk=values['module_id'], course=course)
        with transaction.atomic():
            LearningCourse.objects.select_for_update().get(pk=course.pk)  # serializes position allocation
            position = (course.videos.aggregate(top=Max('position'))['top'] or 0) + 1
            video = VideoLesson.objects.create(course=course, position=position, title=values['title'], summary=values['summary'],
                                               youtube_id=values['youtube'], duration_seconds=values['duration'],
                                               is_published=values['is_published'], module=module)
            AuditLog.record(request.user, 'learning.video_added', video, {'course': course.slug, 'title': video.title})
            went_live = video.is_published and go_live_if_ready(course.pk, request.user)
        return Response({**video_data(video), 'course_went_live': went_live}, status=status.HTTP_201_CREATED)


class VideoDetailView(APIView):
    permission_classes = [SeriesPermission]

    def patch(self, request, pk):
        video = get_object_or_404(VideoLesson, pk=pk)
        data = VideoInput(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        fields = {'title': 'title', 'summary': 'summary', 'youtube': 'youtube_id', 'duration': 'duration_seconds', 'is_published': 'is_published'}
        changed = {}
        for key, attribute in fields.items():
            if key in data.validated_data and getattr(video, attribute) != data.validated_data[key]:
                setattr(video, attribute, data.validated_data[key])
                changed[attribute] = str(data.validated_data[key])
        if 'module_id' in data.validated_data:
            module = None if data.validated_data['module_id'] is None else get_object_or_404(Module, pk=data.validated_data['module_id'], course=video.course)
            if video.module_id != (module.pk if module else None):
                video.module = module
                changed['module'] = str(module.pk) if module else ''
        went_live = False
        if changed:
            with transaction.atomic():
                video.save(update_fields=list(changed))
                AuditLog.record(request.user, 'learning.video_changed', video, changed)
                if changed.get('is_published') == 'True':
                    went_live = go_live_if_ready(video.course_id, request.user)
        video.learners = video.progress.count()
        return Response({**video_data(video), 'course_went_live': went_live})

    def delete(self, request, pk):
        video = get_object_or_404(VideoLesson, pk=pk)
        if video.progress.exists():
            return Response({'detail': 'Learners have watched this video, so it is kept for their progress and certificates. Unpublish it instead.'},
                            status=status.HTTP_400_BAD_REQUEST)
        AuditLog.record(request.user, 'learning.video_deleted', video, {'course': video.course.slug, 'title': video.title})
        video.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OrderInput(serializers.Serializer):
    ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False, max_length=500)


class SeriesOrderView(APIView):
    """Set the episode order. The list must contain every video in the series exactly once."""
    permission_classes = [SeriesPermission]
    permission_action = 'change'

    def post(self, request, pk):
        course = get_object_or_404(LearningCourse, pk=pk)
        data = OrderInput(data=request.data)
        data.is_valid(raise_exception=True)
        ids = data.validated_data['ids']
        with transaction.atomic():
            LearningCourse.objects.select_for_update().get(pk=course.pk)
            existing = set(course.videos.values_list('pk', flat=True))
            if len(ids) != len(set(ids)) or set(ids) != existing:
                return Response({'ids': ['Send every video of this series exactly once.']}, status=status.HTTP_400_BAD_REQUEST)
            # Move out of the way first so the unique (course, position) constraint holds at every step.
            offset = 10000
            for index, video_id in enumerate(ids, 1):
                VideoLesson.objects.filter(pk=video_id).update(position=offset + index)
            for index, video_id in enumerate(ids, 1):
                VideoLesson.objects.filter(pk=video_id).update(position=index)
        AuditLog.record(request.user, 'learning.series_reordered', course, {'ids': ids})
        return Response([video_data(v) for v in videos_of(course)])


class SeriesPublishView(APIView):
    """POST {"live": true|false}. Going live uses the same rules as Django admin's Publish complete courses."""
    permission_classes = [SeriesPermission]

    @property
    def permission_model(self):
        return 'learningcourse'

    permission_action = 'change'

    def post(self, request, pk):
        if not can_publish_courses(request.user):
            return Response({'detail': 'Publishing a course needs the course change and lesson publication permissions.'},
                            status=status.HTTP_403_FORBIDDEN)
        live = request.data.get('live')
        if not isinstance(live, bool):
            return Response({'live': ['Send true or false.']}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            # PostgreSQL cannot lock an aggregated query, so lock the row first and read readiness separately.
            get_object_or_404(LearningCourse.objects.select_for_update(), pk=pk)
            course = courses().get(pk=pk)
            if live and (found := blockers(course)):
                return Response({'detail': ' '.join(found), 'publish_blockers': found}, status=status.HTTP_400_BAD_REQUEST)
            if course.is_active != live:
                course.is_active = live
                course.save(update_fields=['is_active'])
                AuditLog.record(request.user, 'learning.series_published' if live else 'learning.series_unpublished', course, {})
        return Response(course_data(courses().get(pk=pk), request.user))
