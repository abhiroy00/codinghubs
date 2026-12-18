"""Learner-owned progress analytics built from verified LMS activity."""
import calendar
import csv
from datetime import date, datetime, time, timedelta
from io import StringIO

from django.db.models import Avg, Count, F, Max, Q, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.certificates.models import Certificate
from .access import accessible_concepts, accessible_courses
from .activity import streaks
from .models import Concept, LearningCourse, LearningDay, Progress, QuizAttempt, VideoProgress
from .views import PrivateLearningView

MAX_RANGE_DAYS = 366


def date_parameter(value, field):
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValidationError({field: 'Use an ISO date such as 2026-12-11.'})


def selected_range(request):
    today = timezone.localdate()
    end = date_parameter(request.query_params.get('to'), 'to') or today
    start = date_parameter(request.query_params.get('from'), 'from') or end - timedelta(days=29)
    if end > today:
        raise ValidationError({'to': 'The end date cannot be in the future.'})
    if start > end:
        raise ValidationError({'from': 'The start date must not be after the end date.'})
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise ValidationError({'range': f'Select no more than {MAX_RANGE_DAYS} days.'})
    interval = request.query_params.get('interval', 'day')
    if interval not in ('day', 'week', 'month'):
        raise ValidationError({'interval': 'Choose day, week, or month.'})
    return start, end, interval


def bucket_start(day, interval):
    if interval == 'week':
        return day - timedelta(days=day.weekday())
    if interval == 'month':
        return day.replace(day=1)
    return day


def bucket_end(start, interval):
    if interval == 'week':
        return start + timedelta(days=6)
    if interval == 'month':
        return start.replace(day=calendar.monthrange(start.year, start.month)[1])
    return start


def build_activity(start, end, interval, day_rows, quiz_rows):
    buckets = {}
    current = start
    while current <= end:
        key = bucket_start(current, interval)
        if key not in buckets:
            finish = min(end, bucket_end(key, interval))
            label = current.strftime('%a, %d %b') if interval == 'day' else (
                f'{key:%d %b} – {finish:%d %b}' if interval == 'week' else key.strftime('%b %Y'))
            buckets[key] = {'start': max(start, key).isoformat(), 'end': finish.isoformat(), 'label': label,
                            'study_seconds': 0, 'lessons_completed': 0, 'quiz_attempts': 0,
                            'activity_events': 0,
                            '_score_sum': 0, '_score_count': 0}
        current += timedelta(days=1)

    for row in day_rows:
        bucket = buckets.get(bucket_start(row['day'], interval))
        if bucket:
            bucket['study_seconds'] += row['study_seconds']
            bucket['lessons_completed'] += row['lessons_completed']
            bucket['activity_events'] += row['actions']
    for row in quiz_rows:
        bucket = buckets.get(bucket_start(row['day'], interval))
        if bucket:
            bucket['quiz_attempts'] += row['attempts']
            bucket['_score_sum'] += row['score_sum']
            bucket['_score_count'] += row['attempts']
    result = []
    for bucket in buckets.values():
        count = bucket.pop('_score_count')
        total = bucket.pop('_score_sum')
        bucket['average_score'] = round(total / count, 1) if count else None
        result.append(bucket)
    return result


def analytics_data(user, start, end, interval, *, include_full_history=False):
    day_rows = list(LearningDay.objects.filter(user=user, actions__gt=0, day__range=(start, end))
                    .values('day', 'study_seconds', 'lessons_completed', 'actions'))
    range_study_seconds = sum(row['study_seconds'] for row in day_rows)
    range_lessons_completed = sum(row['lessons_completed'] for row in day_rows)
    accessible = LearningCourse.objects.filter(accessible_courses(user), is_archived=False)
    quiz_range = QuizAttempt.objects.filter(
        user=user,
        created_at__gte=timezone.make_aware(datetime.combine(start, time.min)),
        created_at__lt=timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min)),
    ).filter(accessible_concepts(user, 'concept__'))
    quiz_daily = list(quiz_range.annotate(day=TruncDate('created_at', tzinfo=timezone.get_current_timezone()))
                      .values('day').annotate(attempts=Count('pk'), score_sum=Sum('score')).order_by('day'))
    activity = build_activity(start, end, interval, day_rows, quiz_daily)

    quiz_summary = quiz_range.aggregate(attempts=Count('pk'), average=Avg('score'), highest=Max('score'))
    current_quiz_attempts = quiz_range.order_by('-created_at', '-pk').values(
        'pk', 'score', 'question_count', 'correct_count', 'concept_version', 'created_at',
        'concept__slug', 'concept__title', 'concept__published',
        'concept__chapter__module__course__slug', 'concept__chapter__module__course__title',
    )
    history_count = quiz_summary['attempts'] or 0
    history_rows = current_quiz_attempts if include_full_history else current_quiz_attempts[:25]
    history = [{
        'id': row['pk'], 'score': row['score'], 'question_count': row['question_count'],
        'correct_count': row['correct_count'], 'concept_version': row['concept_version'],
        'lesson_slug': row['concept__slug'],
        'lesson_title': row['concept__published'].get('title') or row['concept__title'],
        'course_slug': row['concept__chapter__module__course__slug'],
        'course_title': row['concept__chapter__module__course__title'] or 'Independent learning',
        'created_at': row['created_at'],
    } for row in history_rows]

    weak_topics = list(quiz_range.filter(concept_version=F('concept__version'), concept__version__gt=0)
                       .values('concept__slug', 'concept__title', 'concept__published', 'concept__chapter__module__course__slug')
                       .annotate(attempts=Count('pk'), average=Avg('score'), highest=Max('score'))
                       .filter(attempts__gte=2, average__lt=70).order_by('average', '-attempts')[:5])
    weak_topics = [{
        'slug': row['concept__slug'], 'title': row['concept__published'].get('title') or row['concept__title'],
        'course_slug': row['concept__chapter__module__course__slug'],
        'attempts': row['attempts'], 'average_score': round(row['average'], 1), 'highest_score': row['highest'],
    } for row in weak_topics]

    course_totals = {row['id']: row for row in accessible.annotate(
        lessons=Count('modules__chapters__concepts', filter=Q(modules__chapters__concepts__version__gt=0), distinct=True),
        published_videos=Count('videos', filter=Q(videos__is_published=True), distinct=True),
    ).values('id', 'slug', 'title', 'lessons', 'published_videos')}
    courses = {}
    progress_rows = Progress.objects.filter(
        user=user, version=F('concept__version'), concept__version__gt=0,
    ).filter(accessible_concepts(user, 'concept__')).select_related('concept__chapter__module__course')
    independent_total = Concept.objects.filter(
        accessible_concepts(user), chapter__module__course__isnull=True, version__gt=0,
    ).count()
    for row in progress_rows:
        course = row.concept.chapter.module.course
        key = course.pk if course else None
        state = courses.setdefault(key, {
            'slug': course.slug if course else None,
            'title': course.title if course else 'Independent lessons',
            'completed_lessons': 0, 'last_activity': row.updated_at,
        })
        state['last_activity'] = max(state['last_activity'], row.updated_at)
        if len(set(row.parts)) == 4 and row.best_score >= 80:
            state['completed_lessons'] += 1

    video_rows = VideoProgress.objects.filter(
        user=user, video__is_published=True, video__course__in=accessible,
    ).select_related('video__course')
    for row in video_rows:
        course = row.video.course
        state = courses.setdefault(course.pk, {
            'slug': course.slug, 'title': course.title, 'completed_lessons': 0, 'last_activity': None,
        })
        state['completed_lessons'] += int(row.completed_at is not None)
        last = row.reported_at or row.completed_at
        if last and (state['last_activity'] is None or last > state['last_activity']):
            state['last_activity'] = last

    if None in courses:
        courses[None]['total_lessons'] = independent_total
    for course_id, state in list(courses.items()):
        if course_id is not None:
            totals = course_totals.get(course_id, {})
            state['total_lessons'] = totals.get('lessons', 0) + totals.get('published_videos', 0)
        total = state['total_lessons']
        state['progress_percent'] = round(100 * state['completed_lessons'] / total) if total else 0
        state['last_activity'] = state['last_activity'].isoformat() if state['last_activity'] else None
    course_list = sorted(courses.values(), key=lambda row: row['last_activity'] or '', reverse=True)
    active_total = sum(row['total_lessons'] for row in course_list)
    completed_total = sum(row['completed_lessons'] for row in course_list)

    today = timezone.localdate()
    daily_totals = list(LearningDay.objects.filter(user=user, actions__gt=0).values_list('day', 'study_seconds'))
    all_days = [row[0] for row in daily_totals]
    total_study_seconds = sum(row[1] for row in daily_totals)
    current_streak, longest_streak = streaks(all_days, today)
    active_days = sum(start <= day <= end for day in all_days)
    certificates = Certificate.objects.filter(user=user, status=Certificate.VALID).count()
    average = round(quiz_summary['average'], 1) if quiz_summary['average'] is not None else None
    consistency = round(active_days * 100 / ((end - start).days + 1))

    insights = []
    if active_days:
        insights.append(f'You studied on {active_days} of {((end - start).days + 1)} days in this date range ({consistency}% consistency).')
    else:
        insights.append('No recorded learning activity in this date range yet.')
    if weak_topics:
        insights.append(f'{len(weak_topics)} lesson topic(s) have an average quiz score below 70%; revisit them before moving on.')
    elif history_count and average is not None:
        insights.append('Your quiz average is on track. Keep practising to maintain it.')
    else:
        insights.append('Complete a lesson quiz to see score trends and topic-level guidance here.')
    if current_streak >= 3:
        insights.append(f'You are on a {current_streak}-day learning streak.')

    return {
        'range': {'from': start.isoformat(), 'to': end.isoformat(), 'interval': interval},
        'overview': {
            'total_study_seconds': total_study_seconds,
            'range_study_seconds': range_study_seconds,
            'study_time_source': 'verified video watch progress',
            'lessons_completed': completed_total,
            'range_lessons_completed': range_lessons_completed,
            'total_lessons': active_total,
            'overall_progress': round(100 * completed_total / active_total) if active_total else 0,
            'quiz_average': average,
            'quiz_highest': quiz_summary['highest'],
            'quiz_attempts': history_count,
            'active_courses': len(course_list),
            'active_days': active_days,
            'consistency_percent': consistency,
            'current_streak': current_streak,
            'longest_streak': longest_streak,
            'certificates': certificates,
        },
        'activity': activity,
        'courses': course_list,
        'assessment_history': history,
        'assessment_history_count': history_count,
        'weak_topics': weak_topics,
        'insights': insights,
        'tracking_note': 'Study time counts server-accepted video progress. Reading time is not estimated from tab-open duration. Daily time and completion history begin when analytics tracking is enabled; earlier daily totals are not reconstructed.',
    }


class StudentLearningAnalyticsView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        start, end, interval = selected_range(request)
        download = request.query_params.get('download') == 'csv'
        data = analytics_data(request.user, start, end, interval, include_full_history=download)
        if download:
            output = StringIO(newline='')
            writer = csv.writer(output)
            writer.writerow(['section', 'date', 'course', 'lesson', 'metric', 'value'])
            for name, value in data['overview'].items():
                writer.writerow(['overview', '', '', '', name, value if value is not None else ''])
            for row in data['activity']:
                for metric in ('study_seconds', 'lessons_completed', 'quiz_attempts', 'activity_events', 'average_score'):
                    writer.writerow(['activity', row['start'], '', '', metric, row[metric] if row[metric] is not None else ''])
            for row in data['courses']:
                writer.writerow(['course', '', row['title'], '', 'progress', row['progress_percent']])
                writer.writerow(['course', '', row['title'], '', 'lessons_completed', f"{row['completed_lessons']}/{row['total_lessons']}"])
                writer.writerow(['course', '', row['title'], '', 'last_activity', row['last_activity'] or ''])
            for row in data['assessment_history']:
                writer.writerow(['quiz', row['created_at'].isoformat(), row['course_title'], row['lesson_title'], 'score', row['score']])
            response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = 'attachment; filename="student-progress-report.csv"'
            return response
        return Response(data)
