from collections import defaultdict

from django.db.models import F
from rest_framework import permissions
from rest_framework.pagination import PageNumberPagination

from apps.enrollments.access import eligible_enrollments
from apps.enrollments.models import Enrollment
from .models import Concept, Progress, VideoLesson, VideoProgress
from .views import PrivateLearningView


class MyLearningView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        enrollments = Enrollment.objects.filter(user=request.user).select_related(
            'course__learning_course',
        ).order_by('-enrolled_at', '-pk')
        pagination = PageNumberPagination()
        pagination.page_size = 25
        page = pagination.paginate_queryset(enrollments, request)
        eligible = set(eligible_enrollments().filter(pk__in=[row.pk for row in page]).values_list('pk', flat=True))
        payload = []
        ready = {}
        for enrollment in page:
            learning = getattr(enrollment.course, 'learning_course', None)
            item = {
                'enrollment_id': enrollment.pk,
                'course_slug': enrollment.course.slug,
                'course_title': enrollment.course.name,
                'learning_course_slug': learning.slug if learning else None,
                'availability': 'materials_pending',
                'resume_lesson_slug': None,
                'progress': None,
                'video_series': None,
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
                if videos[course_id]:
                    item.update(availability='ready', video_series={
                        'published_videos': videos[course_id], 'completed_videos': watched[course_id]})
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
        return pagination.get_paginated_response(payload)
