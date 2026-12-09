from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import close_old_connections
from django.test import TestCase, TransactionTestCase, skipUnlessDBFeature
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.certificates.models import Certificate
from .models import LearningCourse, VideoCourseCompletion, VideoLesson, VideoProgress


class VideoResumeTests(TestCase):
    def setUp(self):
        self.student = get_user_model().objects.create_user('resume-student')
        self.other = get_user_model().objects.create_user('resume-other')
        self.course = LearningCourse.objects.create(slug='resume-course', title='Resume course', category='Coding', summary='Resume')
        self.video = VideoLesson.objects.create(course=self.course, position=1, title='First', youtube_id='abcdefghijk', duration_seconds=100, is_published=True)
        self.api = APIClient()
        self.api.force_authenticate(self.student)
        self.path = reverse('video-progress', args=[self.video.pk])
        self.series = reverse('video-series', args=[self.course.slug])

    def report(self, position, elapsed=0):
        VideoProgress.objects.filter(user=self.student, video=self.video).update(reported_at=timezone.now() - timedelta(seconds=elapsed))
        result = self.api.post(self.path, {'position': position}, format='json')
        self.assertEqual(result.status_code, 200)
        return result.json()['videos'][0]

    def test_new_video_resume_starts_at_zero(self):
        item = self.api.get(self.series).json()['videos'][0]
        self.assertEqual(item['last_position'], 0)
        self.assertEqual(item['watched_seconds'], 0)

    def test_rewind_records_playhead_without_losing_watched_progress(self):
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=60, last_position=60)
        item = self.report(20)
        self.assertEqual(item['last_position'], 20)
        self.assertEqual(item['watched_seconds'], 60)
        resumed = self.api.get(self.series).json()['videos'][0]
        self.assertEqual(resumed['last_position'], 20)
        self.assertFalse(resumed['completed'])

    def test_forward_seek_cannot_change_resume_or_bypass_watch_guard(self):
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=20, last_position=12)
        item = self.report(99)
        self.assertEqual(item['last_position'], 12)
        self.assertEqual(item['watched_seconds'], 20)
        self.assertFalse(item['completed'])
        self.assertFalse(Certificate.objects.exists())
        self.assertEqual(self.report(30, elapsed=10)['last_position'], 30)

    def test_completed_video_can_be_rewatched_without_retracting_completion(self):
        completed = timezone.now() - timedelta(days=1)
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=100, last_position=100, completed_at=completed)
        item = self.report(10)
        self.assertEqual(item['last_position'], 10)
        self.assertEqual(item['watched_seconds'], 100)
        self.assertTrue(item['completed'])
        row = VideoProgress.objects.get()
        self.assertEqual(row.completed_at, completed)
        self.report(10)
        self.assertEqual(VideoCourseCompletion.objects.count(), 1)
        self.assertEqual(Certificate.objects.filter(user=self.student).count(), 1)

    def test_interleaved_device_reports_keep_monotonic_aggregate_and_latest_valid_position(self):
        # Two clients share one account. Server-arrival order decides the resume point;
        # old/lower samples never retract accepted watch progress or certificates.
        second = APIClient()
        second.force_authenticate(self.student)
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=60, last_position=60)
        self.report(20)
        self.assertEqual(second.post(self.path, {'position': 50}, format='json').status_code, 200)
        row = VideoProgress.objects.get(user=self.student)
        self.assertEqual((row.watched_seconds, row.last_position), (60, 50))
        rejected = second.post(self.path, {'position': 99}, format='json').json()['videos'][0]
        self.assertEqual((rejected['watched_seconds'], rejected['last_position']), (60, 50))
        self.report(100, elapsed=30)
        self.report(0)
        self.assertEqual(VideoProgress.objects.get(user=self.student).watched_seconds, 100)
        self.assertEqual(VideoCourseCompletion.objects.count(), 1)
        self.assertEqual(Certificate.objects.filter(user=self.student).count(), 1)
        self.api.force_authenticate(self.other)
        other = self.api.get(self.series).json()['videos'][0]
        self.assertEqual((other['watched_seconds'], other['last_position']), (0, 0))

    def test_regressed_server_clock_does_not_increase_forward_allowance(self):
        VideoProgress.objects.create(user=self.student, video=self.video, watched_seconds=20, last_position=12, reported_at=timezone.now() + timedelta(seconds=20))
        item = self.api.post(self.path, {'position': 50}, format='json').json()['videos'][0]
        self.assertEqual((item['watched_seconds'], item['last_position']), (20, 12))


# SQLite serializes its writers and cannot exercise PostgreSQL row-lock races.


class VideoReportConcurrencyTests(TransactionTestCase):
    @skipUnlessDBFeature('has_select_for_update')
    def test_parallel_completion_reports_issue_one_certificate(self):
        user = get_user_model().objects.create_user('parallel-resume')
        course = LearningCourse.objects.create(slug='parallel-resume', title='Parallel resume', category='Coding', summary='Resume')
        video = VideoLesson.objects.create(course=course, position=1, title='Intro', youtube_id='abcdefghijk', duration_seconds=100, is_published=True)
        VideoProgress.objects.create(user=user, video=video, watched_seconds=80, last_position=80,
                                     reported_at=timezone.now() - timedelta(seconds=20))
        path = reverse('video-progress', args=[video.pk])

        def complete():
            close_old_connections()
            try:
                client = APIClient()
                client.force_authenticate(get_user_model().objects.get(pk=user.pk))
                return client.post(path, {'position': 100}, format='json').status_code
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(complete) for _ in range(2)]
            self.assertEqual([future.result(timeout=15) for future in futures], [200, 200])
        self.assertEqual(VideoProgress.objects.get(user=user, video=video).watched_seconds, 100)
        self.assertEqual(VideoCourseCompletion.objects.filter(user=user, course=course).count(), 1)
        self.assertEqual(Certificate.objects.filter(user=user).count(), 1)
