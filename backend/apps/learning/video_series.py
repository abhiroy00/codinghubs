"""Ordered video series: sequential unlock, server-checked watch progress and an automatic completion certificate."""
import re
from django.conf import settings
from urllib.parse import parse_qs, urlparse

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response

from apps.certificates.services import issue_direct
from .access import accessible_courses
from .activity import record_learning
from .models import LearningCourse, VideoCourseCompletion, VideoLesson, VideoProgress
from .views import PrivateLearningView
from .covers import course_cover_urls

COMPLETE_RATIO = 0.9
# Watched time may grow by at most this much video time per second of wall time (YouTube's top speed is 2x),
# counting at most MAX_GAP seconds since the previous report, so a long pause cannot be spent on a skip ahead.
MAX_RATE, MAX_GAP, GRACE = 2, 30, 5
VIDEO_ID = re.compile(r'^[A-Za-z0-9_-]{11}$')


def youtube_id(value):
    """Accepts a video ID or a youtube.com / youtu.be link and returns the 11-character ID."""
    value = (value or '').strip()
    if VIDEO_ID.match(value):
        return value
    url = urlparse(value if '//' in value else f'https://{value}')
    host = (url.hostname or '').removeprefix('www.').removeprefix('m.')
    candidate = ''
    if host == 'youtu.be':
        candidate = url.path.strip('/').split('/')[0]
    elif host in ('youtube.com', 'youtube-nocookie.com'):
        if url.path == '/watch':
            candidate = parse_qs(url.query).get('v', [''])[0]
        elif url.path.split('/')[1:2] in (['embed'], ['shorts'], ['live']):
            candidate = url.path.split('/')[2] if len(url.path.split('/')) > 2 else ''
    if not VIDEO_ID.match(candidate):
        raise ValidationError('Enter a YouTube video link or its 11-character ID.')
    return candidate


def parse_duration(value):
    """Accepts seconds, mm:ss or hh:mm:ss."""
    parts = str(value).strip().split(':')
    if not 1 <= len(parts) <= 3 or not all(p.isdigit() for p in parts) or any(len(p) > 2 for p in parts[1:]):
        raise ValidationError('Enter the duration as seconds, mm:ss or hh:mm:ss.')
    seconds = 0
    for part in parts:
        seconds = seconds * 60 + int(part)
    if seconds < 1:
        raise ValidationError('The duration must be at least one second.')
    return seconds


def published_videos(course):
    return list(course.videos.filter(is_published=True).select_related('module').order_by('position', 'pk'))


def video_thumbnail_url(course, video):
    if course.cover_small_key or course.cover_key:
        return f'{settings.MEDIA_URL}{course.cover_small_key or course.cover_key}'
    return f'https://i.ytimg.com/vi/{video.youtube_id}/mqdefault.jpg'


def series_state(user, course):
    videos = published_videos(course)
    progress = {p.video_id: p for p in VideoProgress.objects.filter(user=user, video__in=videos)}
    items, unlocked = [], True
    for number, video in enumerate(videos, 1):
        row = progress.get(video.pk)
        done = bool(row and row.completed_at)
        items.append({
            'id': video.pk, 'number': number, 'title': video.title, 'summary': video.summary,
            'module': None if not video.module_id else {
                'id': video.module_id, 'slug': video.module.slug, 'number': video.module.number, 'title': video.module.title,
            },
            'thumbnail_url': video_thumbnail_url(course, video),
            'duration_seconds': video.duration_seconds, 'watched_seconds': row.watched_seconds if row else 0,
            'last_position': row.last_position if row else 0,
            'completed': done, 'unlocked': unlocked, 'youtube_id': video.youtube_id if unlocked else None,
        })
        unlocked = unlocked and done
    completion = VideoCourseCompletion.objects.filter(user=user, course=course).select_related('certificate').first()
    certificate = completion.certificate if completion else None
    cover_url, cover_small_url = course_cover_urls(course, videos[0].youtube_id if videos else None)
    return {
        'course': {'slug': course.slug, 'title': course.title, 'summary': course.summary,
                   'cover_url': cover_url, 'cover_small_url': cover_small_url},
        'videos': items,
        'progress': {'completed': sum(item['completed'] for item in items), 'total': len(items)},
        'certificate': {'code': certificate.code, 'status': certificate.status} if certificate else None,
    }


def issue_completion_certificate(user, course):
    videos = published_videos(course)
    if not videos or VideoCourseCompletion.objects.filter(user=user, course=course).exists():
        return
    if VideoProgress.objects.filter(user=user, video__in=videos, completed_at__isnull=False).count() != len(videos):
        return
    certificate = issue_direct(
        None, user=user, recipient_name=(user.get_full_name().strip() or user.get_username())[:80],
        course_name=course.title[:120], completed_on=timezone.localdate(),
        note='Issued automatically after the learner completed every published video in the series.')
    VideoCourseCompletion.objects.create(user=user, course=course, certificate=certificate)


class VideoSeriesView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, course):
        course = get_object_or_404(LearningCourse.objects.filter(accessible_courses(request.user)).select_related('commerce_course__brochure'), slug=course)
        return Response(series_state(request.user, course))


class PublicVideoSeriesView(PrivateLearningView):
    """Read-only playback for explicitly public, active courses; no learner state."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, course):
        course = get_object_or_404(LearningCourse.objects.select_related('commerce_course__brochure'), slug=course, is_active=True, requires_enrollment=False)
        videos = published_videos(course)
        cover_url, cover_small_url = course_cover_urls(course, videos[0].youtube_id if videos else None)
        return Response({
            'public_playback': True,
            'course': {'slug': course.slug, 'title': course.title, 'summary': course.summary,
                       'cover_url': cover_url, 'cover_small_url': cover_small_url},
            'videos': [{
                'id': video.pk, 'number': number, 'title': video.title, 'summary': video.summary,
                'module': None if not video.module_id else {
                    'id': video.module_id, 'slug': video.module.slug, 'number': video.module.number, 'title': video.module.title,
                },
                'thumbnail_url': video_thumbnail_url(course, video),
                'duration_seconds': video.duration_seconds, 'youtube_id': video.youtube_id,
                'watched_seconds': 0, 'last_position': 0, 'completed': False, 'unlocked': True,
            } for number, video in enumerate(videos, 1)],
            'progress': {'completed': 0, 'total': len(videos)},
            'certificate': None,
        })


class VideoProgressInput(serializers.Serializer):
    position = serializers.FloatField(min_value=0, max_value=86400)


class VideoProgressView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        data = VideoProgressInput(data=request.data)
        data.is_valid(raise_exception=True)
        courses = LearningCourse.objects.filter(accessible_courses(request.user))
        video = get_object_or_404(VideoLesson.objects.select_related('course__commerce_course__brochure').filter(is_published=True, course__in=courses), pk=pk)
        earlier = [v.pk for v in published_videos(video.course) if (v.position, v.pk) < (video.position, video.pk)]
        if VideoProgress.objects.filter(user=request.user, video_id__in=earlier, completed_at__isnull=False).count() != len(earlier):
            return Response({'detail': 'Finish the previous video to unlock this one.'}, status=403)
        with transaction.atomic():
            # Serialize reports per learner, including first reports on different videos.
            # This also keeps automatic course-certificate issuance single-writer.
            get_user_model().objects.select_for_update().get(pk=request.user.pk)
            row, _ = VideoProgress.objects.get_or_create(user=request.user, video=video)
            row = VideoProgress.objects.select_for_update().get(pk=row.pk)
            now = timezone.now()
            elapsed = max(0, (now - row.reported_at).total_seconds()) if row.reported_at else 0
            gap = min(elapsed, MAX_GAP)
            position = min(int(data.validated_data['position']), video.duration_seconds)
            position_before = row.last_position
            was_completed = row.completed_at is not None
            accepted = False
            if position <= row.watched_seconds + gap * MAX_RATE + GRACE:
                row.watched_seconds = max(row.watched_seconds, position)
                row.last_position = position
                accepted = True
            row.reported_at = now
            if not row.completed_at and row.watched_seconds >= video.duration_seconds * COMPLETE_RATIO:
                row.completed_at = now
            row.save(update_fields=['watched_seconds', 'last_position', 'reported_at', 'completed_at'])
            # Count elapsed playback time only when an accepted sample advances the playhead.
            # `watched_seconds` is content position and would overstate time spent at 2x speed.
            # A delayed heartbeat is ambiguous: the player may have been paused or
            # offline, so do not credit even a capped slice of that idle interval.
            study_delta = int(elapsed) if accepted and position > position_before and elapsed <= MAX_GAP else 0
            completion_delta = int(not was_completed and row.completed_at is not None)
            if study_delta or completion_delta:
                record_learning(request.user, study_seconds=study_delta, lessons_completed=completion_delta)
            if row.completed_at:
                issue_completion_certificate(request.user, video.course)
        return Response(series_state(request.user, video.course))
