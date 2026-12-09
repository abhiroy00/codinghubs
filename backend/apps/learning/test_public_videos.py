from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.certificates.models import Certificate
from .models import LearningCourse, VideoCourseCompletion, VideoLesson, VideoProgress


class PublicVideoPlaybackTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.course = LearningCourse.objects.create(slug='public-python', title='Python', is_active=True, requires_enrollment=False)
        cls.first = VideoLesson.objects.create(course=cls.course, position=1, title='One', youtube_id='aaaaaaaaaaa', duration_seconds=60, is_published=True)
        cls.second = VideoLesson.objects.create(course=cls.course, position=2, title='Two', youtube_id='bbbbbbbbbbb', duration_seconds=90, is_published=True)
        VideoLesson.objects.create(course=cls.course, position=3, title='Draft', youtube_id='ccccccccccc', duration_seconds=90, is_published=False)
        cls.student = get_user_model().objects.create_user('public-video-student')

    def setUp(self):
        self.client = APIClient()
        self.url = reverse('public-video-series', args=[self.course.slug])

    def test_public_published_playlist_plays_without_credentials_or_progress_writes(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data['public_playback'])
        self.assertEqual([v['title'] for v in data['videos']], ['One', 'Two'])
        self.assertEqual([v['youtube_id'] for v in data['videos']], ['aaaaaaaaaaa', 'bbbbbbbbbbb'])
        self.assertTrue(all(v['unlocked'] for v in data['videos']))
        self.assertEqual(data['progress'], {'completed': 0, 'total': 2})
        self.assertIsNone(data['certificate'])
        self.assertIn('no-store', response['Cache-Control'])
        self.assertFalse(VideoProgress.objects.exists())
        self.assertFalse(VideoCourseCompletion.objects.exists())
        self.assertFalse(Certificate.objects.exists())

    def test_restricted_inactive_and_unknown_courses_are_not_exposed(self):
        for values in [{'requires_enrollment': True}, {'requires_enrollment': False, 'is_active': False}]:
            LearningCourse.objects.filter(pk=self.course.pk).update(**values)
            self.assertEqual(self.client.get(self.url).status_code, 404)
        self.assertEqual(self.client.get(reverse('public-video-series', args=['unknown'])).status_code, 404)

    def test_authenticated_caller_cannot_use_public_route_to_bypass_restricted_course(self):
        LearningCourse.objects.filter(pk=self.course.pk).update(requires_enrollment=True)
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_personal_progress_is_not_returned_by_public_route(self):
        VideoProgress.objects.create(user=self.student, video=self.first, watched_seconds=30, last_position=10)
        self.client.force_authenticate(self.student)
        data = self.client.get(self.url).json()
        self.assertEqual(data['videos'][0]['watched_seconds'], 0)
        self.assertEqual(data['videos'][0]['last_position'], 0)
        self.assertIsNone(data['certificate'])

    def test_preview_cannot_submit_progress_and_original_series_still_requires_authentication(self):
        self.assertEqual(self.client.post(self.url, {'position': 60}, format='json').status_code, 405)
        self.assertEqual(self.client.post(reverse('video-progress', args=[self.first.pk]), {'position': 60}, format='json').status_code, 401)
        self.assertEqual(self.client.get(reverse('video-series', args=[self.course.slug])).status_code, 401)
        self.assertFalse(VideoProgress.objects.exists())

    def test_unpublishing_a_video_removes_it_on_next_read(self):
        VideoLesson.objects.filter(pk=self.first.pk).update(is_published=False)
        data = self.client.get(self.url).json()
        self.assertEqual([v['title'] for v in data['videos']], ['Two'])
        self.assertEqual(data['videos'][0]['number'], 1)
        self.assertEqual(data['progress']['total'], 1)
