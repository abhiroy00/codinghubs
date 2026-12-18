"""The learner's dashboard: streak, weekly goal, work to continue, classes, and recent activity in one request."""
from collections import Counter
from datetime import timedelta

from django.db.models import Count, Exists, F, Q, Sum
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response

from apps.accounts.models import StudentProfile
from apps.batches.models import ClassNotification, Session
from apps.batches.views import session_membership, session_payload
from apps.certificates.models import Certificate
from .access import accessible_concepts, accessible_courses
from .activity import streaks
from .assessments import passed_assignments
from .models import (AssignmentSubmission, Concept, LearningCourse, LearningDay, LearningNotification, Progress,
                     QuizAttempt, VideoProgress)
from .views import PrivateLearningView

CLASS_WINDOW_DAYS = 14


def lesson_ref(concept):
    course = concept.chapter.module.course
    return {'title': concept.published.get('title', concept.title), 'slug': concept.slug, 'course_slug': course.slug if course else None}


def pending_work(user):
    current = accessible_concepts(user, 'concept__')
    submissions = (AssignmentSubmission.objects.filter(current, user=user, concept_version=F('concept__version'))
                   .select_related('concept__chapter__module__course').order_by('-submitted_at'))
    passed = passed_assignments(user)
    awaiting, resubmit, seen = [], [], set()
    for submission in submissions:
        concept = submission.concept
        if concept.pk in seen:
            continue
        seen.add(concept.pk)
        # The newest submission for the current lesson version decides what the learner should do next.
        if submission.status == 'submitted':
            awaiting.append({**lesson_ref(concept), 'submitted_at': submission.submitted_at})
        elif (concept.pk, concept.version) not in passed:
            resubmit.append({**lesson_ref(concept), 'score': submission.score, 'reviewed_at': submission.reviewed_at})
    in_progress = []
    for row in (Progress.objects.filter(current, user=user, version=F('concept__version'))
                .select_related('concept__chapter__module__course').order_by('-updated_at')[:20]):
        if len(set(row.parts)) < 4 or row.best_score < 80:
            in_progress.append({**lesson_ref(row.concept), 'parts_done': len(set(row.parts)), 'best_score': row.best_score})
        if len(in_progress) == 3:
            break
    return {'continue': in_progress, 'awaiting_review': awaiting[:5], 'resubmit': resubmit[:5]}


def recent_activity(user, limit=8):
    events = []
    for attempt in QuizAttempt.objects.filter(user=user).select_related('concept').order_by('-created_at')[:limit]:
        events.append({'kind': 'quiz', 'title': attempt.concept.published.get('title', attempt.concept.title),
                       'detail': f'Quiz score {attempt.score}%', 'at': attempt.created_at})
    for submission in AssignmentSubmission.objects.filter(user=user).select_related('concept').order_by('-submitted_at')[:limit]:
        title = submission.assignment_snapshot.get('title') or submission.concept.title
        events.append({'kind': 'assignment', 'title': title, 'detail': 'Assignment submitted', 'at': submission.submitted_at})
        if submission.reviewed_at:
            events.append({'kind': 'review', 'title': title, 'detail': f'Assignment reviewed: {submission.score}%', 'at': submission.reviewed_at})
    for row in VideoProgress.objects.filter(user=user, completed_at__isnull=False).select_related('video').order_by('-completed_at')[:limit]:
        events.append({'kind': 'video', 'title': row.video.title, 'detail': 'Video completed', 'at': row.completed_at})
    return sorted(events, key=lambda event: event['at'], reverse=True)[:limit]


def learning_totals(user):
    course_key = 'chapter__module__course_id'
    published = Concept.objects.filter(
        accessible_courses(user, 'chapter__module__course__'), version__gt=0,
    ).order_by()
    course_totals = {
        row['id']: row['lessons'] + row['published_video_count']
        for row in LearningCourse.objects.filter(accessible_courses(user), is_archived=False).annotate(
            lessons=Count('modules__chapters__concepts', filter=Q(modules__chapters__concepts__version__gt=0), distinct=True),
            published_video_count=Count('videos', filter=Q(videos__is_published=True), distinct=True),
        ).values('id', 'lessons', 'published_video_count')
    }
    finished_lessons = Counter(
        course_id for course_id, parts in Progress.objects.filter(
            user=user, concept_id__in=published.values('pk'),
            version=F('concept__version'), best_score__gte=80,
        ).values_list(f'concept__{course_key}', 'parts') if len(set(parts)) == 4
    )
    finished_videos = Counter(VideoProgress.objects.filter(
        user=user, video__is_published=True, video__course_id__in=course_totals, completed_at__isnull=False,
    ).values_list('video__course_id', flat=True))
    completed_courses = sum(
        total > 0 and finished_lessons[course_id] + finished_videos[course_id] >= total
        for course_id, total in course_totals.items()
    )
    return {
        'completed_courses': completed_courses,
        'study_seconds': LearningDay.objects.filter(user=user, actions__gt=0).aggregate(total=Sum('study_seconds', default=0))['total'],
        'watched_seconds': VideoProgress.objects.filter(user=user).aggregate(total=Sum('watched_seconds', default=0))['total'],
    }


class DashboardView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user, now = request.user, timezone.now()
        today = timezone.localdate()
        today_activity = LearningDay.objects.filter(user=user, day=today, actions__gt=0).values(
            'study_seconds', 'lessons_completed', 'actions'
        ).first() or {'study_seconds': 0, 'lessons_completed': 0, 'actions': 0}
        today_quizzes = QuizAttempt.objects.filter(
            user=user, created_at__date=today,
        ).filter(accessible_concepts(user, 'concept__')).count()
        days = list(LearningDay.objects.filter(user=user, actions__gt=0, day__gte=today - timedelta(days=400)).values_list('day', flat=True))
        current, longest = streaks(days, today)
        monday = today - timedelta(days=today.weekday())
        week = [monday + timedelta(days=offset) for offset in range(7)]
        profile = StudentProfile.objects.filter(user=user).only('weekly_goal_days').first()
        sessions = (Session.objects.filter(Exists(session_membership(user)), batch__is_active=True, cancelled=False,
                                           ends_at__gt=now, starts_at__lt=now + timedelta(days=CLASS_WINDOW_DAYS))
                    .select_related('batch__classroom').order_by('starts_at')[:5])
        return Response({
            'today': today,
            'today_activity': {**today_activity, 'quiz_attempts': today_quizzes},
            **learning_totals(user),
            'streak': {'current': current, 'longest': longest, 'active_today': today in days},
            'goal': {'days_per_week': profile.weekly_goal_days if profile else 5,
                     'active_days': sum(day in days for day in week),
                     'week': [{'date': day, 'active': day in days} for day in week]},
            **pending_work(user),
            'upcoming_classes': [session_payload(session, now, include_link=False) for session in sessions],
            'recent_activity': recent_activity(user),
            'certificates': Certificate.objects.filter(user=user, status=Certificate.VALID).count(),
            'unread_notifications': (ClassNotification.objects.filter(user=user, read_at__isnull=True).count()
                                     + LearningNotification.objects.filter(recipient=user, read_at__isnull=True).count()),
        })
