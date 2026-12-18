"""Private, cross-device notes and bookmarks for the ordered video series."""
from urllib.parse import urlparse

from django.db import IntegrityError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .access import accessible_courses
from .models import LearningCourse, VideoBookmark, VideoLesson, VideoNote, VideoProgress
from .views import PrivateLearningView


def unlocked_video_ids(user):
    courses = LearningCourse.objects.filter(accessible_courses(user)).filter(videos__is_published=True).distinct()
    completed = set(VideoProgress.objects.filter(
        user=user, video__course__in=courses, video__is_published=True, completed_at__isnull=False,
    ).values_list('video_id', flat=True))
    unlocked = set()
    previous_complete = {}
    for course_id, video_id in VideoLesson.objects.filter(
        course__in=courses, is_published=True,
    ).order_by('course_id', 'position', 'pk').values_list('course_id', 'pk'):
        is_unlocked = previous_complete.get(course_id, True)
        if is_unlocked:
            unlocked.add(video_id)
        previous_complete[course_id] = is_unlocked and video_id in completed
    return unlocked


def video_for_user(user, video_id):
    video = get_object_or_404(VideoLesson.objects.select_related('course', 'module').filter(
        course__in=LearningCourse.objects.filter(accessible_courses(user)), is_published=True,
    ), pk=video_id)
    if video.pk not in unlocked_video_ids(user):
        from django.http import Http404
        raise Http404
    return video


def note_payload(row):
    video = row.video
    module = row.module or (video.module if video else None)
    course = row.course or (video.course if video else (module.course if module else (row.concept.chapter.module.course if row.concept_id else None)))
    return {
        'id': row.pk, 'timestamp_seconds': row.timestamp_seconds, 'title': row.title, 'content': row.content,
        'content_format': row.content_format, 'is_starred': row.is_starred, 'revision_status': row.revision_status,
        'document_version': row.document_version, 'deleted_at': row.deleted_at,
        'created_at': row.created_at, 'updated_at': row.updated_at,
        'video': None if video is None else {'id': video.pk, 'title': video.title, 'duration_seconds': video.duration_seconds, 'position': video.position},
        'course': None if course is None else {'slug': course.slug, 'title': course.title},
        'module': None if module is None else {'id': module.pk, 'number': module.number, 'title': module.title},
        'lesson': None if row.concept_id is None else {'slug': row.concept.slug, 'title': row.concept.published.get('title') or row.concept.title},
        'kind': 'note',
        'discussion_id': str(row.discussion_id) if row.discussion_id else None,
    }


def bookmark_payload(row):
    video = row.video
    module = video.module
    return {
        'id': row.pk, 'timestamp_seconds': row.timestamp_seconds, 'title': row.title,
        'description': row.description, 'created_at': row.created_at, 'updated_at': row.updated_at,
        'is_starred': row.is_starred, 'revision_status': row.revision_status, 'deleted_at': row.deleted_at,
        'document_version': int(row.updated_at.timestamp() * 1000000), 'kind': 'video_bookmark',
        'video': {'id': video.pk, 'title': video.title, 'duration_seconds': video.duration_seconds, 'position': video.position},
        'course': {'slug': video.course.slug, 'title': video.course.title},
        'module': None if module is None else {'id': module.pk, 'number': module.number, 'title': module.title},
    }


class VideoNoteInput(serializers.Serializer):
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=86400)
    content = serializers.CharField(min_length=1, max_length=20000, trim_whitespace=True)
    title = serializers.CharField(max_length=180, required=False, default='Untitled note', trim_whitespace=True)


class VideoBookmarkInput(serializers.Serializer):
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=86400)
    title = serializers.CharField(min_length=1, max_length=150, trim_whitespace=True)
    description = serializers.CharField(max_length=2000, allow_blank=True, required=False, default='', trim_whitespace=True)


def validate_timestamp(data, video):
    if data['timestamp_seconds'] > video.duration_seconds:
        raise serializers.ValidationError({'timestamp_seconds': 'Timestamp must be within the video duration.'})


def filtered_rows(request, rows, *, text_field=None):
    query = request.query_params.get('q', '').strip()[:100]
    course = request.query_params.get('course', '').strip()[:100]
    module = request.query_params.get('module', '').strip()
    lesson = request.query_params.get('lesson', '').strip()
    ordering = request.query_params.get('ordering', 'latest')
    if ordering not in ('latest', 'oldest'):
        raise serializers.ValidationError({'ordering': 'Choose latest or oldest.'})
    if course:
        rows = rows.filter(video__course__slug=course)
    if module:
        if not module.isdigit():
            raise serializers.ValidationError({'module': 'Choose a valid module.'})
        rows = rows.filter(video__module_id=int(module))
    if lesson:
        if not lesson.isdigit():
            raise serializers.ValidationError({'lesson': 'Choose a valid video.'})
        rows = rows.filter(video_id=int(lesson))
    if query and text_field:
        rows = rows.filter(**{f'{text_field}__icontains': query})
    return rows.order_by('-updated_at', '-pk') if ordering == 'latest' else rows.order_by('updated_at', 'pk')


class NoteListPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 100


class VideoNotesView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, video_id):
        video = video_for_user(request.user, video_id)
        rows = VideoNote.objects.filter(user=request.user, video=video, deleted_at__isnull=True).select_related('video__course', 'video__module').order_by('timestamp_seconds', 'pk')
        return Response([note_payload(row) for row in rows])

    def post(self, request, video_id):
        video = video_for_user(request.user, video_id)
        data = VideoNoteInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        validate_timestamp(values, video)
        row = VideoNote.objects.create(user=request.user, video=video, **values)
        return Response(note_payload(row), status=201)


class VideoNoteCollectionView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        video_ids = unlocked_video_ids(request.user)
        rows = VideoNote.objects.filter(user=request.user, video_id__in=video_ids, deleted_at__isnull=True).select_related('video__course', 'video__module')
        rows = filtered_rows(request, rows, text_field='content')
        pagination = NoteListPagination()
        page = pagination.paginate_queryset(rows, request)
        return pagination.get_paginated_response([note_payload(row) for row in page])


class VideoNoteDetailView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self, user, pk):
        return get_object_or_404(VideoNote.objects.filter(
            user=user, video_id__in=unlocked_video_ids(user), deleted_at__isnull=True,
        ).select_related('video__course', 'video__module'), pk=pk)

    def patch(self, request, pk):
        row = self.get_object(request.user, pk)
        data = VideoNoteInput(data={**{
            'timestamp_seconds': row.timestamp_seconds, 'content': row.content, 'title': row.title,
        }, **request.data}, partial=False)
        data.is_valid(raise_exception=True)
        validate_timestamp(data.validated_data, row.video)
        expected = request.data.get('document_version')
        if expected is not None and expected != row.document_version:
            return Response({'detail': 'This note changed elsewhere. Reload it before saving.', 'document_version': row.document_version}, status=409)
        for key, value in data.validated_data.items():
            setattr(row, key, value)
        row.document_version += 1
        row.save(update_fields=['timestamp_seconds', 'title', 'content', 'document_version', 'updated_at'])
        return Response(note_payload(row))

    def delete(self, request, pk):
        row = self.get_object(request.user, pk)
        row.deleted_at = timezone.now()
        row.save(update_fields=['deleted_at', 'updated_at'])
        return Response(status=204)


class VideoBookmarksView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, video_id):
        video = video_for_user(request.user, video_id)
        rows = VideoBookmark.objects.filter(user=request.user, video=video, deleted_at__isnull=True).select_related('video__course', 'video__module').order_by('timestamp_seconds', 'pk')
        return Response([bookmark_payload(row) for row in rows])

    def post(self, request, video_id):
        video = video_for_user(request.user, video_id)
        data = VideoBookmarkInput(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        validate_timestamp(values, video)
        try:
            row, created = VideoBookmark.objects.get_or_create(
                user=request.user, video=video, timestamp_seconds=values['timestamp_seconds'],
                defaults={'title': values['title'], 'description': values['description']},
            )
        except IntegrityError:
            row = VideoBookmark.objects.get(user=request.user, video=video, timestamp_seconds=values['timestamp_seconds'])
            created = False
        return Response(bookmark_payload(row), status=201 if created else 200)


class VideoBookmarkCollectionView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        video_ids = unlocked_video_ids(request.user)
        rows = VideoBookmark.objects.filter(user=request.user, video_id__in=video_ids, deleted_at__isnull=True).select_related('video__course', 'video__module')
        rows = filtered_rows(request, rows, text_field='title')
        pagination = NoteListPagination()
        page = pagination.paginate_queryset(rows, request)
        return pagination.get_paginated_response([bookmark_payload(row) for row in page])


class VideoBookmarkDetailView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self, user, pk):
        return get_object_or_404(VideoBookmark.objects.filter(
            user=user, video_id__in=unlocked_video_ids(user), deleted_at__isnull=True,
        ).select_related('video__course', 'video__module'), pk=pk)

    def patch(self, request, pk):
        row = self.get_object(request.user, pk)
        data = VideoBookmarkInput(data={**{
            'timestamp_seconds': row.timestamp_seconds, 'title': row.title, 'description': row.description,
        }, **request.data}, partial=False)
        data.is_valid(raise_exception=True)
        validate_timestamp(data.validated_data, row.video)
        duplicate = VideoBookmark.objects.filter(
            user=request.user, video=row.video, timestamp_seconds=data.validated_data['timestamp_seconds'],
        ).exclude(pk=row.pk).exists()
        if duplicate:
            raise serializers.ValidationError({'timestamp_seconds': 'A bookmark already exists at this timestamp.'})
        for key, value in data.validated_data.items():
            setattr(row, key, value)
        row.save(update_fields=['timestamp_seconds', 'title', 'description', 'updated_at'])
        return Response(bookmark_payload(row))

    def delete(self, request, pk):
        row = self.get_object(request.user, pk)
        row.deleted_at = timezone.now()
        row.save(update_fields=['deleted_at', 'updated_at'])
        return Response(status=204)


def resource_kind(url):
    path = urlparse(url).path.lower()
    if 'github.com' in (urlparse(url).hostname or '').lower():
        return 'GitHub'
    if path.endswith('.pdf'):
        return 'PDF'
    if path.endswith(('.ppt', '.pptx')):
        return 'Presentation'
    if path.endswith(('.zip', '.tar', '.gz')):
        return 'Source files'
    if path.endswith(('.csv', '.xlsx', '.json', '.parquet')):
        return 'Dataset'
    return 'Reference'


class VideoCourseResourcesView(PrivateLearningView):
    """Published course resources already supplied by reviewed lessons; never fetches external links."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, course_slug):
        course = get_object_or_404(LearningCourse.objects.filter(accessible_courses(request.user)), slug=course_slug)
        from .models import Concept
        resources = []
        concepts = Concept.objects.filter(
            chapter__module__course=course, version__gt=0,
        ).select_related('chapter__module').order_by('chapter__module__number', 'chapter__position', 'position', 'pk')
        for lesson in concepts:
            snapshot = lesson.published
            module = lesson.chapter.module
            for ref in snapshot.get('references', []):
                if isinstance(ref, dict) and isinstance(ref.get('url'), str) and ref['url'].startswith('https://'):
                    resources.append({'kind': resource_kind(ref['url']), 'title': str(ref.get('title') or 'Course reference')[:250],
                        'url': ref['url'][:2000], 'module': {'id': module.pk, 'number': module.number, 'title': module.title},
                        'lesson': {'slug': lesson.slug, 'title': snapshot.get('title', lesson.title)}})
            content = snapshot.get('content', {})
            for part in ('concept', 'practice', 'industry', 'assessment'):
                for block in content.get(part, {}).get('blocks', []):
                    if isinstance(block, dict) and block.get('type') == 'code' and isinstance(block.get('body'), str):
                        resources.append({'kind': 'Source code', 'title': str(block.get('title') or f'{part.title()} example')[:250],
                            'body': block['body'][:20000], 'module': {'id': module.pk, 'number': module.number, 'title': module.title},
                            'lesson': {'slug': lesson.slug, 'title': snapshot.get('title', lesson.title)}})
                if len(resources) >= 500:
                    break
            assignment = content.get('assessment', {}).get('assignment', {})
            if isinstance(assignment, dict) and assignment:
                fields = [f'{key.replace("_", " ").title()}: {value}' for key, value in assignment.items() if isinstance(value, str) and value.strip()]
                if fields:
                    resources.append({'kind': 'Assignment', 'title': 'Practice assignment', 'body': '\n\n'.join(fields)[:20000],
                        'module': {'id': module.pk, 'number': module.number, 'title': module.title},
                        'lesson': {'slug': lesson.slug, 'title': snapshot.get('title', lesson.title)}})
            for question in content.get('assessment', {}).get('quiz', []):
                if isinstance(question, dict) and isinstance(question.get('question'), str):
                    resources.append({'kind': 'Practice question', 'title': question['question'][:250],
                        'body': '\n'.join(str(option) for option in question.get('options', []) if isinstance(option, str))[:4000],
                        'module': {'id': module.pk, 'number': module.number, 'title': module.title},
                        'lesson': {'slug': lesson.slug, 'title': snapshot.get('title', lesson.title)}})
            if len(resources) >= 500:
                break
        for ref in course.sources if isinstance(course.sources, list) else []:
            if isinstance(ref, dict) and isinstance(ref.get('url'), str) and ref['url'].startswith('https://'):
                resources.append({'kind': resource_kind(ref['url']), 'title': str(ref.get('title') or 'Course reference')[:250],
                    'url': ref['url'][:2000], 'module': None, 'lesson': None})
        return Response(resources[:500])
