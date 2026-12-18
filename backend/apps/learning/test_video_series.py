from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.certificates.models import Certificate
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .models import LearningCourse, LearningDay, VideoCourseCompletion, VideoLesson, VideoProgress
from .video_series import parse_duration, youtube_id


class VideoSeriesTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        users = get_user_model()
        cls.staff = users.objects.create_superuser('series-staff')
        cls.student = users.objects.create_user('series-student', first_name='Asha', last_name='Verma')
        cls.other = users.objects.create_user('series-visitor')
        category = CourseCategory.objects.create(slug='ai', name='AI')
        cls.product = Course.objects.create(category=category, slug='ai-engineer', name='AI Engineer')
        cls.course = LearningCourse.objects.create(slug='ai-engineer-series', title='AI Engineer', category='AI',
                                                   summary='Video series', commerce_course=cls.product, requires_enrollment=True)
        cls.first = VideoLesson.objects.create(course=cls.course, position=1, title='Intro', youtube_id='aaaaaaaaaaa',
                                               duration_seconds=60, is_published=True)
        cls.second = VideoLesson.objects.create(course=cls.course, position=2, title='Vectors', youtube_id='bbbbbbbbbbb',
                                                duration_seconds=60, is_published=True)
        VideoLesson.objects.create(course=cls.course, position=3, title='Draft', youtube_id='ccccccccccc', duration_seconds=60)
        Enrollment.objects.create(user=cls.student, course=cls.product, granted_by=cls.staff)

    def setUp(self):
        self.api = APIClient()
        self.api.force_authenticate(self.student)
        self.series = reverse('video-series', args=[self.course.slug])

    def report(self, video, position, after=None):
        if after is not None:
            VideoProgress.objects.filter(user=self.student, video=video).update(reported_at=timezone.now() - timedelta(seconds=after))
        return self.api.post(reverse('video-progress', args=[video.pk]), {'position': position}, format='json')

    def watch(self, video):
        self.report(video, 0)
        self.report(video, 30, after=30)
        return self.report(video, 60, after=30)

    def test_youtube_links_and_durations_are_normalized(self):
        for value in ('dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?t=3', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x',
                      'youtube.com/embed/dQw4w9WgXcQ', 'https://m.youtube.com/shorts/dQw4w9WgXcQ'):
            self.assertEqual(youtube_id(value), 'dQw4w9WgXcQ')
        for value in ('https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', ''):
            with self.assertRaises(ValidationError):
                youtube_id(value)
        self.assertEqual([parse_duration(v) for v in ('75', '12:34', '1:02:03')], [75, 754, 3723])
        for value in ('0', '1:2:3:4', '12:345', 'ten'):
            with self.assertRaises(ValidationError):
                parse_duration(value)

    def test_series_requires_enrollment_and_hides_locked_videos(self):
        visitor = APIClient()
        self.assertEqual(visitor.get(self.series).status_code, 401)
        visitor.force_authenticate(self.other)
        self.assertEqual(visitor.get(self.series).status_code, 404)
        self.assertEqual(visitor.post(reverse('video-progress', args=[self.first.pk]), {'position': 1}, format='json').status_code, 404)

        data = self.api.get(self.series).json()
        self.assertEqual([v['title'] for v in data['videos']], ['Intro', 'Vectors'])
        self.assertEqual([v['unlocked'] for v in data['videos']], [True, False])
        self.assertEqual([v['youtube_id'] for v in data['videos']], ['aaaaaaaaaaa', None])
        self.assertEqual(data['progress'], {'completed': 0, 'total': 2})
        self.assertEqual(self.report(self.second, 5).status_code, 403)
        self.assertFalse(VideoProgress.objects.filter(video=self.second).exists())

    def test_skipping_ahead_does_not_count_as_watching(self):
        long = VideoLesson.objects.create(course=self.course, position=0, title='Long', youtube_id='ddddddddddd',
                                          duration_seconds=600, is_published=True)
        self.report(long, 0)
        self.assertEqual(self.report(long, 500).json()['videos'][0]['watched_seconds'], 0)
        # A long pause still allows only one heartbeat's worth of progress.
        self.assertEqual(self.report(long, 500, after=3600).json()['videos'][0]['watched_seconds'], 0)
        self.assertEqual(self.report(long, 40, after=20).json()['videos'][0]['watched_seconds'], 40)
        self.assertFalse(self.report(long, 600).json()['videos'][0]['completed'])

    def test_delayed_heartbeat_does_not_credit_idle_time_to_study_analytics(self):
        self.report(self.first, 0)
        response = self.report(self.first, 30, after=60)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(LearningDay.objects.filter(user=self.student).exists())

        self.report(self.first, 40, after=10)
        day = LearningDay.objects.get(user=self.student, day=timezone.localdate())
        self.assertEqual(day.study_seconds, 10)

    def test_watching_every_video_unlocks_the_next_and_issues_one_certificate(self):
        data = self.watch(self.first).json()
        self.assertTrue(data['videos'][0]['completed'])
        self.assertEqual((data['videos'][1]['unlocked'], data['videos'][1]['youtube_id']), (True, 'bbbbbbbbbbb'))
        self.assertIsNone(data['certificate'])
        learning = self.api.get(reverse('my-learning')).json()['results'][0]
        self.assertEqual((learning['availability'], learning['video_series']), ('ready', {
            'published_videos': 2, 'completed_videos': 1, 'watched_videos': 1,
            'watched_seconds': 60, 'total_duration_seconds': 120,
        }))
        self.assertIsNotNone(learning['last_activity_at'])

        data = self.watch(self.second).json()
        self.assertEqual(data['progress'], {'completed': 2, 'total': 2})
        certificate = Certificate.objects.get(user=self.student)
        self.assertEqual(data['certificate'], {'code': certificate.code, 'status': 'valid'})
        self.assertEqual((certificate.recipient_name, certificate.course_name), ('Asha Verma', 'AI Engineer'))
        self.assertEqual(self.api.get('/api/certificates/mine/').json()['certificates'][0]['code'], certificate.code)

        self.report(self.second, 60, after=10)
        certificate.status = Certificate.REVOKED
        certificate.save(update_fields=['status'])
        self.report(self.second, 60, after=10)
        self.assertEqual(Certificate.objects.filter(user=self.student).count(), 1)
        self.assertEqual(VideoCourseCompletion.objects.get().certificate, certificate)

    def test_revoked_enrollment_blocks_progress(self):
        Enrollment.objects.filter(user=self.student).update(revoked_at=timezone.now())
        self.assertEqual(self.api.get(self.series).status_code, 404)
        self.assertEqual(self.report(self.first, 1).status_code, 404)

    def test_staff_can_publish_a_video_only_course_and_catalog_counts_videos(self):
        self.course.is_active = False
        self.course.save(update_fields=['is_active'])
        self.client.force_login(self.staff)
        detail = reverse('admin:learning_learningcourse_change', args=[self.course.pk])
        self.assertContains(self.client.get(detail), 'Publish the course.')
        admin_url = reverse('admin:learning_learningcourse_changelist')
        self.client.post(admin_url, {'action': 'publish_complete_courses', '_selected_action': self.course.pk, 'index': 0})
        self.course.refresh_from_db()
        self.assertTrue(self.course.is_active)
        self.assertContains(self.client.get(detail), 'Ready for an enrolled learner smoke test.')
        entry = next(c for c in self.client.get('/api/learning/courses/').json() if c['slug'] == self.course.slug)
        self.assertEqual(entry['video_count'], 2)

        VideoLesson.objects.update(is_published=False)
        self.course.is_active = False
        self.course.save(update_fields=['is_active'])
        self.client.post(admin_url, {'action': 'publish_complete_courses', '_selected_action': self.course.pk, 'index': 0})
        self.course.refresh_from_db()
        self.assertFalse(self.course.is_active)
        self.assertContains(self.client.get(detail), 'Publish lessons or series videos')
