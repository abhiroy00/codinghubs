from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from .models import (Chapter, Concept, LearningCourse, LearningDay, Module, Progress,
                     QuizAttempt, VideoLesson, VideoProgress, empty_content)

URL = '/api/learning/analytics/'


class StudentLearningAnalyticsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        users = get_user_model()
        cls.student = users.objects.create_user('analytics-learner')
        cls.other = users.objects.create_user('analytics-other')
        cls.course = LearningCourse.objects.create(slug='analytics-course', title='Analytics course',
            category='Engineering', summary='Test course')
        module = Module.objects.create(number=1, slug='analytics-module', title='Analytics module', course=cls.course)
        chapter = Chapter.objects.create(module=module, position=1, title='Analytics chapter')
        content = empty_content()
        content['assessment']['quiz'] = [{'question': 'One plus one?', 'options': ['2', '3'],
            'answer': 0, 'explanation': 'Two.'}]
        cls.lesson = Concept.objects.create(chapter=chapter, position=1, slug='analytics-lesson',
            title='Analytics lesson', version=1,
            published={'title': 'Analytics lesson', 'content': content})
        cls.video = VideoLesson.objects.create(course=cls.course, position=1, title='Analytics video',
            youtube_id='abcdefghijk', duration_seconds=200, is_published=True)

    def setUp(self):
        self.api = APIClient()
        self.api.force_authenticate(self.student)
        self.today = timezone.localdate()
        self.yesterday = self.today - timedelta(days=1)

    def attempt(self, user, score, created_at):
        return QuizAttempt.objects.create(user=user, concept=self.lesson, concept_version=1,
            answers=[0], score=score, question_count=1, correct_count=int(score == 100), created_at=created_at)

    def test_requires_authentication(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)

    def test_overview_date_filters_activity_course_progress_and_weak_topics(self):
        LearningDay.objects.create(user=self.student, day=self.yesterday, actions=1,
            study_seconds=60, lessons_completed=0)
        LearningDay.objects.create(user=self.student, day=self.today, actions=2,
            study_seconds=120, lessons_completed=1)
        self.attempt(self.student, 40, timezone.now() - timedelta(days=1))
        self.attempt(self.student, 60, timezone.now())
        self.attempt(self.other, 100, timezone.now())
        Progress.objects.create(user=self.student, concept=self.lesson, version=1,
            parts=['concept', 'example', 'practice', 'review'], best_score=80)
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=120,
            last_position=120, reported_at=timezone.now(), completed_at=timezone.now())
        VideoProgress.objects.create(user=self.other, video=self.video, watched_seconds=190,
            last_position=190, reported_at=timezone.now(), completed_at=timezone.now())

        private_course = LearningCourse.objects.create(slug='analytics-private', title='Private course',
            category='Engineering', summary='Restricted', requires_enrollment=True)
        private_module = Module.objects.create(number=2, slug='analytics-private-module',
            title='Restricted module', course=private_course)
        private_chapter = Chapter.objects.create(module=private_module, position=1, title='Restricted chapter')
        private_lesson = Concept.objects.create(chapter=private_chapter, position=1, slug='private-analytics-lesson',
            title='Private lesson', version=1, published={'title': 'Private lesson', 'content': empty_content()})
        Progress.objects.create(user=self.student, concept=private_lesson, version=1,
            parts=['concept', 'practice', 'industry', 'assessment'], best_score=100)
        VideoProgress.objects.create(user=self.student,
            video=VideoLesson.objects.create(course=private_course, position=1, title='Private video',
                youtube_id='bcdefghijkl', duration_seconds=200, is_published=True),
            watched_seconds=190, last_position=190, completed_at=timezone.now())
        QuizAttempt.objects.create(user=self.student, concept=private_lesson, concept_version=1,
            answers=[0], score=100, question_count=1, correct_count=1, created_at=timezone.now())

        response = self.api.get(URL, {'from': self.yesterday.isoformat(), 'to': self.today.isoformat(), 'interval': 'day'})

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['overview']['total_study_seconds'], 180)
        self.assertEqual(data['overview']['lessons_completed'], 2)
        self.assertEqual(data['overview']['total_lessons'], 2)
        self.assertEqual(data['overview']['overall_progress'], 100)
        self.assertEqual(data['overview']['active_courses'], 1)
        self.assertEqual(data['overview']['quiz_attempts'], 2)
        self.assertEqual(data['overview']['quiz_average'], 50)
        self.assertEqual(data['overview']['quiz_highest'], 60)
        self.assertEqual(data['overview']['active_days'], 2)
        self.assertEqual(data['assessment_history_count'], 2)
        self.assertEqual(len(data['weak_topics']), 1)
        self.assertEqual([row['quiz_attempts'] for row in data['activity']], [1, 1])
        self.assertEqual([row['study_seconds'] for row in data['activity']], [60, 120])
        self.assertEqual([row['activity_events'] for row in data['activity']], [1, 2])
        self.assertEqual(data['courses'][0]['completed_lessons'], 2)

        yesterday_only = self.api.get(URL, {'from': self.yesterday.isoformat(), 'to': self.yesterday.isoformat()}).json()
        today_only = self.api.get(URL, {'from': self.today.isoformat(), 'to': self.today.isoformat()}).json()
        self.assertEqual(yesterday_only['overview']['range_study_seconds'], 60)
        self.assertEqual(today_only['overview']['range_study_seconds'], 120)
        self.assertEqual(yesterday_only['activity'][0]['study_seconds'], 60)
        self.assertEqual(today_only['activity'][0]['study_seconds'], 120)

    def test_date_filters_grouping_and_validation(self):
        yesterday_result = self.api.get(URL, {'from': self.yesterday.isoformat(), 'to': self.yesterday.isoformat()})
        self.assertEqual(yesterday_result.status_code, 200)
        self.assertEqual(len(yesterday_result.json()['activity']), 1)
        week_start = self.today - timedelta(days=self.today.weekday())
        weekly = self.api.get(URL, {'from': week_start.isoformat(), 'to': self.today.isoformat(), 'interval': 'week'})
        self.assertEqual(weekly.status_code, 200)
        self.assertEqual(len(weekly.json()['activity']), 1)
        self.assertEqual(self.api.get(URL, {'from': 'not-a-date'}).status_code, 400)
        self.assertEqual(self.api.get(URL, {'interval': 'year'}).status_code, 400)
        self.assertEqual(self.api.get(URL, {'from': (self.today - timedelta(days=366)).isoformat(),
            'to': self.today.isoformat()}).status_code, 400)

    def test_report_download_is_csv_and_scoped_to_current_student(self):
        self.attempt(self.student, 75, timezone.now())
        self.attempt(self.other, 100, timezone.now())
        response = self.api.get(URL, {'download': 'csv'})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response['Content-Type'].startswith('text/csv'))
        self.assertIn('student-progress-report.csv', response['Content-Disposition'])
        body = response.content.decode()
        self.assertIn('quiz,', body)
        self.assertIn('Analytics lesson', body)
        self.assertNotIn('analytics-other', body)

    def test_lesson_completion_and_video_progress_update_daily_metrics(self):
        result = self.api.patch('/api/learning/concepts/analytics-lesson/progress/', {
            'version': 1, 'parts': ['concept', 'practice', 'industry', 'assessment'],
        }, format='json')
        self.assertEqual(result.status_code, 200, result.content)
        quiz_url = '/api/learning/concepts/analytics-lesson/quiz/'
        payload = {'version': 1, 'answers': [0]}
        self.assertEqual(self.api.post(quiz_url, payload, format='json').status_code, 200)
        self.assertEqual(self.api.post(quiz_url, payload, format='json').status_code, 200)
        daily = LearningDay.objects.get(user=self.student, day=self.today)
        self.assertEqual(daily.lessons_completed, 1)

        now = timezone.now()
        VideoProgress.objects.create(user=self.student, video=self.video, reported_at=now - timedelta(seconds=5))
        with patch('apps.learning.video_series.timezone.now', return_value=now):
            result = self.api.post(f'/api/learning/videos/{self.video.pk}/progress/', {'position': 10}, format='json')
        self.assertEqual(result.status_code, 200, result.content)
        daily.refresh_from_db()
        self.assertEqual(daily.study_seconds, 5)

    def test_analytics_query_count_is_bounded_without_course_per_row_queries(self):
        with CaptureQueriesContext(connection) as queries:
            response = self.api.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertLessEqual(len(queries), 14, '\n'.join(query['sql'] for query in queries))
