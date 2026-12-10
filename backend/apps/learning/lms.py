from collections import defaultdict

from django.conf import settings
from django.db.models import F, Max
from rest_framework import permissions
from rest_framework.pagination import PageNumberPagination

from apps.enrollments.access import eligible_enrollments
from apps.enrollments.models import Enrollment
from .access import accessible_courses
from .models import Concept, LearningCourse, Progress, VideoLesson, VideoProgress
from .views import PrivateLearningView


class MyLearningView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        enrollments = list(Enrollment.objects.filter(user=request.user).select_related(
            'course__learning_course', 'course__category',
        ).order_by('-enrolled_at', '-pk'))
        pagination = PageNumberPagination()
        pagination.page_size = 25
        eligible = set(eligible_enrollments().filter(pk__in=[row.pk for row in enrollments]).values_list('pk', flat=True))
        payload = []
        ready = {}
        represented_courses = set()
        for enrollment in enrollments:
            learning = getattr(enrollment.course, 'learning_course', None)
            if learning:
                represented_courses.add(learning.pk)
            item = {
                'enrollment_id': enrollment.pk,
                'course_slug': enrollment.course.slug,
                'course_title': enrollment.course.name,
                'learning_course_slug': learning.slug if learning else None,
                'category': learning.category if learning else enrollment.course.category.name,
                'effort_hours': learning.effort_hours if learning else None,
                'cover_url': f'{settings.MEDIA_URL}{learning.cover_key}' if learning and learning.cover_key else None,
                'cover_small_url': f'{settings.MEDIA_URL}{learning.cover_small_key}' if learning and learning.cover_small_key else None,
                'availability': 'materials_pending',
                'resume_lesson_slug': None,
                'progress': None,
                'video_series': None,
                'last_activity_at': None,
            }
            payload.append(item)
            if enrollment.pk not in eligible:
                item['availability'] = 'access_unavailable'
            elif learning and learning.is_active:
                ready[learning.pk] = item

        if ready:
            course_field = 'chapter__module__course_id'
            lessons = defaultdict(list)
            for course_id, slug in Concept.objects.filter(
                chapter__module__course_id__in=ready, version__gt=0,
            ).values_list(course_field, 'slug'):
                lessons[course_id].append(slug)
            current_progress = defaultdict(list)
            for progress in Progress.objects.filter(
                user=request.user, concept__chapter__module__course_id__in=ready,
                version=F('concept__version'), concept__version__gt=0,
            ).select_related('concept__chapter__module').order_by('-updated_at', '-pk'):
                current_progress[progress.concept.chapter.module.course_id].append(progress)
            videos = defaultdict(int)
            for course_id in VideoLesson.objects.filter(course_id__in=ready, is_published=True).values_list('course_id', flat=True):
                videos[course_id] += 1
            watched = defaultdict(int)
            for course_id in VideoProgress.objects.filter(
                user=request.user, video__course_id__in=ready, video__is_published=True, completed_at__isnull=False,
            ).values_list('video__course_id', flat=True):
                watched[course_id] += 1
            for course_id, item in ready.items():
                history = current_progress[course_id]
                if history:
                    item['last_activity_at'] = history[0].updated_at
                if videos[course_id]:
                    item.update(availability='ready', video_series={
                        'published_videos': videos[course_id], 'completed_videos': watched[course_id]})
            video_activity = VideoProgress.objects.filter(
                user=request.user, video__course_id__in=ready, video__is_published=True,
            ).values('video__course_id').annotate(last_activity=Max('reported_at'))
            for row in video_activity:
                course_id = row['video__course_id']
                last_activity = row['last_activity']
                if last_activity and (not ready[course_id]['last_activity_at'] or last_activity > ready[course_id]['last_activity_at']):
                    ready[course_id]['last_activity_at'] = last_activity

            for course_id, item in ready.items():
                if not lessons[course_id]:
                    continue
                history = current_progress[course_id]
                item.update(
                    availability='ready',
                    resume_lesson_slug=history[0].concept.slug if history else lessons[course_id][0],
                    progress={
                        'published_lessons': len(lessons[course_id]),
                        'completed_lessons': sum(len(set(row.parts)) == 4 and row.best_score >= 80 for row in history),
                    },
                )

        # Free video series do not create commerce enrollments. Keep a learner's
        # started, currently accessible series in My Learning so progress is findable.
        started_ids = set(VideoProgress.objects.filter(
            user=request.user, video__is_published=True,
            video__course__in=LearningCourse.objects.filter(accessible_courses(request.user)),
        ).values_list('video__course_id', flat=True).distinct()) - represented_courses
        if started_ids:
            started_courses = LearningCourse.objects.filter(
                pk__in=started_ids, videos__is_published=True,
            ).distinct().order_by('title', 'pk')
            published_counts = defaultdict(int)
            completed_counts = defaultdict(int)
            first_video = {}
            for course_id, youtube_id in VideoLesson.objects.filter(
                course__in=started_courses, is_published=True,
            ).order_by('position', 'pk').values_list('course_id', 'youtube_id'):
                published_counts[course_id] += 1
                first_video.setdefault(course_id, youtube_id)
            for course_id in VideoProgress.objects.filter(
                user=request.user, video__course__in=started_courses,
                video__is_published=True, completed_at__isnull=False,
            ).values_list('video__course_id', flat=True):
                completed_counts[course_id] += 1
            last_activity = dict(VideoProgress.objects.filter(
                user=request.user, video__course__in=started_courses, video__is_published=True,
            ).values('video__course_id').annotate(last_activity=Max('reported_at')).values_list('video__course_id', 'last_activity'))
            for course in started_courses:
                payload.append({
                    'enrollment_id': -course.pk,
                    'course_slug': course.slug,
                    'course_title': course.title,
                    'cover_url': f'{settings.MEDIA_URL}{course.cover_key}' if course.cover_key else (f'https://i.ytimg.com/vi/{first_video[course.pk]}/hqdefault.jpg' if first_video.get(course.pk) else None),
                    'cover_small_url': f'{settings.MEDIA_URL}{course.cover_small_key}' if course.cover_small_key else (f'https://i.ytimg.com/vi/{first_video[course.pk]}/mqdefault.jpg' if first_video.get(course.pk) else None),
                    'learning_course_slug': course.slug,
                    'category': course.category,
                    'effort_hours': course.effort_hours,
                    'availability': 'ready',
                    'resume_lesson_slug': None,
                    'progress': None,
                    'video_series': {
                        'published_videos': published_counts[course.pk],
                        'completed_videos': completed_counts[course.pk],
                    },
                    'last_activity_at': last_activity.get(course.pk),
                })

        page = pagination.paginate_queryset(payload, request)
        return pagination.get_paginated_response(page)
