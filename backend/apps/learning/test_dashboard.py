from datetime import date, timedelta
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import StudentProfile
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .activity import record_learning, streaks
from .models import AssignmentSubmission, Chapter, Concept, LearningCourse, LearningDay, Module, Progress, VideoLesson, VideoProgress, empty_content

URL = '/api/lms/v1/dashboard/'


class StreakTests(SimpleTestCase):
    def test_current_and_longest_streaks(self):
        today = date(2026, 12, 7)
        day = lambda n: today - timedelta(days=n)
        self.assertEqual(streaks([], today), (0, 0))
        self.assertEqual(streaks([day(0), day(1), day(2)], today), (3, 3))
        # Nothing yet today keeps yesterday's streak alive.
        self.assertEqual(streaks([day(1), day(2)], today), (2, 2))
        self.assertEqual(streaks([day(2), day(3)], today), (0, 2))
        self.assertEqual(streaks([day(0), day(5), day(6), day(7), day(8)], today), (1, 4))


class DashboardTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        users = get_user_model()
        cls.student = users.objects.create_user('learner')
        staff = users.objects.create_superuser('reviewer')
        category = CourseCategory.objects.create(slug='eng', name='Engineering')
        product = Course.objects.create(category=category, slug='eng-program', name='Engineering program')
        course = LearningCourse.objects.create(slug='eng-labs', title='Engineering labs', category='Engineering', summary='Labs',
                                               commerce_course=product, requires_enrollment=True)
        chapter = Chapter.objects.create(module=Module.objects.create(number=1, slug='basics', title='Basics', course=course), position=1, title='Basics')
        content = empty_content()
        content['assessment']['quiz'] = [{'question': 'Two plus two?', 'options': ['3', '4'], 'answer': 1, 'explanation': 'Four.'}]
        content['assessment']['assignment'] = {'task': 'Write a function.'}
        snapshot = {'title': 'Functions', 'seo_description': 'Functions', 'content': content}
        cls.lesson = Concept.objects.create(chapter=chapter, position=1, slug='functions', title='Functions', version=1, published=snapshot)
        cls.reviewed = Concept.objects.create(chapter=chapter, position=2, slug='loops', title='Loops', version=1,
                                              published={**snapshot, 'title': 'Loops'})
        Enrollment.objects.create(user=cls.student, course=product, granted_by=staff)
        AssignmentSubmission.objects.create(user=cls.student, concept=cls.reviewed, concept_version=1, request_key=uuid4(), response='First try',
                                            assignment_snapshot={'title': 'Loops', 'assignment': {'task': 'Write a loop.'}}, status='reviewed', score=50, reviewer=staff, review_version=1, reviewed_at=timezone.now())

    def setUp(self):
        cache.clear()
        self.api = APIClient()
        self.api.force_authenticate(self.student)

    def test_requires_sign_in(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)

    def test_today_stats_are_zero_until_real_learning_activity_exists(self):
        data = self.api.get(URL).json()
        self.assertEqual(data['today_activity'], {
            'study_seconds': 0, 'lessons_completed': 0, 'quiz_attempts': 0, 'actions': 0,
        })
        self.api.post('/api/learning/concepts/functions/quiz/', {'version': 1, 'answers': [1]}, format='json')
        data = self.api.get(URL).json()
        self.assertEqual(data['today_activity']['quiz_attempts'], 1)
        self.assertEqual(data['today_activity']['actions'], 1)

    def test_learning_actions_build_the_streak_and_weekly_goal(self):
        today = timezone.localdate()
        LearningDay.objects.create(user=self.student, day=today - timedelta(days=1), actions=2)
        LearningDay.objects.create(user=self.student, day=today - timedelta(days=2))
        lesson = '/api/learning/concepts/functions/'
        self.assertEqual(self.api.patch(lesson + 'progress/', {'version': 1, 'parts': ['concept']}, format='json').status_code, 200)
        self.assertEqual(self.api.post(lesson + 'quiz/', {'version': 1, 'answers': [1]}, format='json').status_code, 200)
        self.assertEqual(LearningDay.objects.get(user=self.student, day=today).actions, 2)

        data = self.api.get(URL).json()
        self.assertEqual(data['streak'], {'current': 3, 'longest': 3, 'active_today': True})
        monday = today - timedelta(days=today.weekday())
        expected = sum(monday <= today - timedelta(days=n) for n in range(3))
        self.assertEqual((data['goal']['days_per_week'], data['goal']['active_days'], len(data['goal']['week'])), (5, expected, 7))
        self.assertEqual([item['slug'] for item in data['continue']], ['functions'])
        self.assertEqual(data['continue'][0]['parts_done'], 1)
        self.assertEqual(data['recent_activity'][0]['detail'], 'Quiz score 100%')

        StudentProfile.objects.create(user=self.student, weekly_goal_days=3)
        self.assertEqual(self.api.get(URL).json()['goal']['days_per_week'], 3)
        self.assertEqual(self.api.patch('/api/auth/profile/student/', {'weekly_goal_days': 8}, format='json').status_code, 400)

    def test_dashboard_totals_are_scoped_to_the_learner(self):
        course = self.lesson.chapter.module.course
        video = VideoLesson.objects.create(course=course, position=1, title='Functions', duration_seconds=240, is_published=True)
        VideoProgress.objects.create(user=self.student, video=video, watched_seconds=120)
        VideoProgress.objects.create(user=get_user_model().objects.create_user('other'), video=video, watched_seconds=180)
        LearningDay.objects.create(user=self.student, day=timezone.localdate(), study_seconds=45)
        parts = ['concept', 'example', 'practice', 'review']
        Progress.objects.create(user=self.student, concept=self.lesson, version=1, parts=parts, best_score=90)
        Progress.objects.create(user=self.student, concept=self.reviewed, version=0, parts=parts, best_score=90)
        data = self.api.get(URL).json()
        self.assertEqual((data['completed_courses'], data['watched_seconds']), (0, 120))
        self.assertEqual(data['study_seconds'], 45)

        Progress.objects.filter(user=self.student, concept=self.reviewed).update(version=1)
        data = self.api.get(URL).json()
        self.assertEqual((data['completed_courses'], data['watched_seconds']), (0, 120))

        VideoProgress.objects.filter(user=self.student, video=video).update(completed_at=timezone.now())
        self.assertEqual(self.api.get(URL).json()['completed_courses'], 1)

    def test_non_learning_edits_and_duplicate_progress_saves_do_not_extend_activity(self):
        endpoint = '/api/learning/concepts/functions/progress/'
        self.assertEqual(self.api.patch(endpoint, {'version': 1, 'notes': 'My private reminder.'}, format='json').status_code, 200)
        self.assertFalse(LearningDay.objects.filter(user=self.student).exists())

        payload = {'version': 1, 'parts': ['concept']}
        self.assertEqual(self.api.patch(endpoint, payload, format='json').status_code, 200)
        daily = LearningDay.objects.get(user=self.student, day=timezone.localdate())
        self.assertEqual(daily.actions, 1)
        self.assertEqual(self.api.patch(endpoint, payload, format='json').status_code, 200)
        self.assertEqual(self.api.patch(endpoint, {'version': 1, 'bookmark': True}, format='json').status_code, 200)
        daily.refresh_from_db()
        self.assertEqual(daily.actions, 1)

    def test_pending_assignments_follow_the_latest_submission(self):
        data = self.api.get(URL).json()
        self.assertEqual([(item['slug'], item['score']) for item in data['resubmit']], [('loops', 50)])
        self.assertEqual(data['awaiting_review'], [])

        self.api.post('/api/learning/concepts/loops/submissions/', {'version': 1, 'request_key': str(uuid4()),
                      'response': 'Second attempt with tests and an explanation.'}, format='json')
        data = self.api.get(URL).json()
        self.assertEqual(([item['slug'] for item in data['awaiting_review']], data['resubmit']), (['loops'], []))

    def test_revoked_access_hides_lesson_work(self):
        Enrollment.objects.filter(user=self.student).update(revoked_at=timezone.now())
        data = self.api.get(URL).json()
        self.assertEqual((data['continue'], data['resubmit'], data['awaiting_review']), ([], [], []))

    def test_concurrent_first_action_counts_once_per_call(self):
        record_learning(self.student)
        with patch('apps.learning.activity.LearningDay.objects.filter') as filtered:
            filtered.return_value.update.side_effect = [0, 1]
            record_learning(self.student)  # create collides with the existing row, then increments it
        self.assertEqual(LearningDay.objects.get(user=self.student).actions, 1)
