from datetime import timedelta
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from apps.payments.models import Order
from .models import Chapter, Concept, LearningCourse, Module, Progress, VideoLesson, VideoProgress, empty_content
from .quality import validate_content


class CoreLMSTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        users = get_user_model()
        cls.student = users.objects.create_user('enrolled')
        cls.other = users.objects.create_user('visitor')
        cls.staff = users.objects.create_superuser('publisher')
        category = CourseCategory.objects.create(slug='engineering', name='Engineering')
        cls.product = Course.objects.create(category=category, slug='engineering-program', name='Engineering program')
        cls.course = LearningCourse.objects.create(
            slug='engineering-labs', title='Engineering labs', category='Engineering', summary='Project-based Python',
            commerce_course=cls.product, requires_enrollment=True,
        )
        module = Module.objects.create(number=1, slug='python', title='Python', course=cls.course)
        cls.chapter = Chapter.objects.create(module=module, position=1, title='Basics')
        content = empty_content()
        content['concept']['blocks'] = [{'type': 'text', 'body': 'Private course material'}]
        content['assessment']['quiz'] = [{'question': 'Is this a quiz?', 'options': ['Yes', 'No'], 'answer': 0, 'explanation': 'This is a quiz.'}]
        snapshot = {'title': 'Private lesson', 'seo_description': 'Private summary', 'content': content}
        cls.first = Concept.objects.create(chapter=cls.chapter, position=1, slug='first-lesson', title='First', version=1, published=snapshot)
        cls.second = Concept.objects.create(chapter=cls.chapter, position=2, slug='second-lesson', title='Second', version=2, published=snapshot)
        order = Order.objects.create(
            user=cls.student, course=cls.product, razorpay_order_id='order_lms', amount=1000, status=Order.STATUS_PAID,
        )
        cls.enrollment = Enrollment.objects.create(user=cls.student, course=cls.product, order=order)

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.api = APIClient()
        self.lesson = f'/api/learning/concepts/{self.first.slug}/'
        self.curriculum = f'/api/learning/curriculum/?course={self.course.slug}'

    def test_restricted_content_requires_verified_enrollment_on_every_student_surface(self):
        self.assertEqual(self.api.get(self.lesson).status_code, 404)
        self.assertEqual(self.api.get(self.curriculum).json(), [])
        page = self.api.get(f'/learn/{self.course.slug}/{self.first.slug}/')
        self.assertEqual(page.status_code, 200)
        self.assertIn('no-store', page['Cache-Control'])
        self.assertNotContains(page, 'Private course material')
        self.assertNotContains(self.api.get('/sitemap-learning.xml'), self.first.slug)

        self.api.force_authenticate(self.other)
        grant = Enrollment.objects.create(user=self.other, course=self.product)
        self.assertEqual(self.api.get(self.lesson).status_code, 404)
        self.assertEqual(self.api.get(self.lesson + 'submissions/').status_code, 404)
        self.assertEqual(self.api.get(self.lesson + 'quiz-attempts/').status_code, 404)
        self.assertEqual(self.api.patch(self.lesson + 'progress/', {'version': 1}, format='json').status_code, 404)
        self.assertEqual(self.api.post(self.lesson + 'quiz/', {'version': 1, 'answers': [0]}, format='json').status_code, 404)
        submission = {'version': 1, 'request_key': str(uuid4()), 'response': 'A valid assignment response.'}
        self.assertEqual(self.api.post(self.lesson + 'submissions/', submission, format='json').status_code, 404)

        grant.granted_by = self.staff
        grant.save()
        self.assertEqual(self.api.get(self.lesson).status_code, 200)
        self.api.force_authenticate(self.student)
        self.assertEqual(self.api.get(self.curriculum).json()[0]['title'], 'Python')
        self.assertIn('no-store', self.api.get(self.lesson)['Cache-Control'])
        self.assertEqual(self.api.post(self.lesson + 'quiz/', {'version': 1, 'answers': [0]}, format='json').status_code, 200)
        self.assertEqual(len(self.api.get('/api/learning/progress/').json()), 1)
        self.enrollment.revoked_at = timezone.now()
        self.enrollment.save()
        self.assertEqual(self.api.get(self.lesson).status_code, 404)
        self.assertEqual(self.api.get('/api/learning/progress/').json(), [])
        summary = self.api.get(f'/api/learning/summary/?course={self.course.slug}').json()
        self.assertEqual(summary['modules'], [])

    def test_student_catalog_only_exposes_study_destination_to_eligible_learners(self):
        catalog = '/api/learning/courses/'
        student_catalog = catalog + '?student=1'
        self.assertNotIn('can_study', self.api.get(catalog).json()[0])
        response = self.api.get(student_catalog)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.assertFalse(response.json()[0]['can_study'])
        self.assertIsNone(response.json()[0]['first_lesson_slug'])
        self.api.force_authenticate(self.student)
        course = self.api.get(student_catalog).json()[0]
        self.assertTrue(course['can_study'])
        self.assertEqual(course['first_lesson_slug'], self.first.slug)
        Enrollment.objects.filter(pk=self.enrollment.pk).update(revoked_at=timezone.now())
        course = self.api.get(student_catalog).json()[0]
        self.assertFalse(course['can_study'])
        self.assertIsNone(course['first_lesson_slug'])

    def test_my_learning_tracks_current_progress_and_preserves_unmapped_enrollments(self):
        path = reverse('my-learning')
        self.assertEqual(self.api.get(path).status_code, 401)
        self.api.force_authenticate(self.student)
        manual = Course.objects.create(category=self.product.category, slug='unmapped', name='Unmapped')
        Enrollment.objects.create(user=self.student, course=manual, granted_by=self.staff)
        other_product = Course.objects.create(category=self.product.category, slug='other', name='Other')
        Enrollment.objects.create(user=self.other, course=other_product, granted_by=self.staff)
        Progress.objects.create(user=self.student, concept=self.second, version=1, best_score=100)
        first_response = self.api.get(path)
        self.assertIn('no-store', first_response['Cache-Control'])
        unmapped, published = first_response.json()['results']
        self.assertEqual(unmapped['availability'], 'materials_pending')
        self.assertIsNone(unmapped['progress'])
        self.assertEqual(published['resume_lesson_slug'], self.first.slug)
        self.assertEqual(published['progress'], {'published_lessons': 2, 'completed_lessons': 0})
        self.assertEqual(published['effort_hours'], self.course.effort_hours)
        activity_progress = Progress.objects.create(user=self.student, concept=self.first, version=1, best_score=100)
        published = self.api.get(path).json()['results'][1]
        self.assertIsNotNone(published['last_activity_at'])
        student_activity = published['last_activity_at']
        Progress.objects.create(user=self.other, concept=self.second, version=2, best_score=100)
        Progress.objects.filter(user=self.other, concept=self.second).update(updated_at=timezone.now() + timedelta(days=1))
        self.assertEqual(self.api.get(path).json()['results'][1]['last_activity_at'], student_activity)
        activity_progress.delete()
        Progress.objects.filter(user=self.student, concept=self.second).update(
            version=2, parts=list(empty_content()), best_score=80,
        )
        published = self.api.get(path).json()['results'][1]
        self.assertEqual(published['resume_lesson_slug'], self.second.slug)
        self.assertEqual(published['progress']['completed_lessons'], 1)
        video = VideoLesson.objects.create(course=self.course, position=1, title='Course video',
            youtube_id='abcdefghijk', duration_seconds=600, is_published=True)
        VideoProgress.objects.create(user=self.student, video=video, watched_seconds=180, last_position=180)
        VideoProgress.objects.create(user=self.other, video=video, watched_seconds=420, last_position=420)
        published = self.api.get(path).json()['results'][1]
        self.assertEqual(published['video_series'], {
            'published_videos': 1, 'completed_videos': 0, 'watched_videos': 1,
            'watched_seconds': 180, 'total_duration_seconds': 600,
        })
        self.enrollment.order.status = Order.STATUS_FAILED
        self.enrollment.order.save()
        published = self.api.get(path).json()['results'][1]
        self.assertEqual(published['availability'], 'access_unavailable')
        self.assertIsNone(published['resume_lesson_slug'])
        self.assertIsNone(published['last_activity_at'])

    def test_staff_can_publish_a_complete_course_and_search_catalog(self):
        self.course.is_active = False
        self.course.save()
        draft = Concept.objects.create(chapter=self.chapter, position=3, slug='draft', title='Draft')
        self.client.force_login(self.staff)
        admin_url = reverse('admin:learning_learningcourse_changelist')
        action = {'action': 'publish_complete_courses', '_selected_action': self.course.pk, 'index': 0}
        self.assertRedirects(self.client.post(admin_url, action), admin_url)
        self.course.refresh_from_db()
        self.assertFalse(self.course.is_active)
        draft.published = self.first.published
        draft.version = 1
        draft.save()
        self.assertRedirects(self.client.post(admin_url, action), admin_url)
        catalog = '/api/learning/courses/'
        result = self.api.get(catalog, {'q': 'python', 'category': 'engineering', 'level': 'beginner'}).json()
        self.assertEqual([course['slug'] for course in result], [self.course.slug])
        self.assertEqual(result[0]['published_count'], 3)
        self.assertEqual(self.api.get(catalog, {'level': 'advanced'}).json(), [])
        self.api.force_authenticate(self.student)
        self.assertEqual(self.api.get(self.lesson).status_code, 200)

    def test_pilot_readiness_reports_empty_modules_mapping_and_eligible_access(self):
        self.client.force_login(self.staff)
        detail = reverse('admin:learning_learningcourse_change', args=[self.course.pk])
        self.assertContains(self.client.get(detail), 'Ready for an enrolled learner smoke test.')
        Module.objects.create(number=2, slug='empty-labs', title='Empty labs', course=self.course)
        self.product.is_active = False
        self.product.save(update_fields=['is_active'])
        self.enrollment.revoked_at = timezone.now()
        self.enrollment.save(update_fields=['revoked_at'])
        response = self.client.get(detail)
        self.assertContains(response, 'Activate the mapped commerce course')
        self.assertContains(response, 'Complete reviewed lesson publication (2 of 2 published)')
        self.assertContains(response, 'Verify a learner enrollment')
        self.assertNotContains(response, 'Ready for an enrolled learner smoke test.')

        self.course.is_active = False
        self.course.save(update_fields=['is_active'])
        admin_url = reverse('admin:learning_learningcourse_changelist')
        self.assertContains(self.client.get(admin_url), '2 of 2')
        self.client.post(admin_url, {'action': 'publish_complete_courses', '_selected_action': self.course.pk, 'index': 0})
        self.course.refresh_from_db()
        self.assertFalse(self.course.is_active)

    def test_video_sources_and_transcripts_follow_lesson_access(self):
        video = {
            'type': 'video', 'title': 'Demonstration', 'body': 'https://media.example.com/lesson.mp4',
            'transcript': 'Private video notes', 'captions_url': '',
        }
        content = self.first.published['content']
        content['concept']['blocks'].append(video)
        validate_content(content)
        for replacement in ({'body': 'http://media.example.com/lesson.mp4'}, {'transcript': ''}, {'captions_url': 42}):
            with self.subTest(replacement=replacement):
                content['concept']['blocks'][-1] = {**video, **replacement}
                with self.assertRaises(ValidationError):
                    validate_content(content)
        content['concept']['blocks'][-1] = video
        self.first.save(update_fields=['published'])
        self.assertEqual(self.api.get(self.lesson).status_code, 404)
        response = self.api.get(f'/learn/{self.course.slug}/{self.first.slug}/')
        self.assertNotContains(response, 'Private video notes')
        self.assertNotContains(response, 'media.example.com')
        self.api.force_authenticate(self.student)
        published = self.api.get(self.lesson).json()['content']['concept']['blocks']
        self.assertEqual(published[-1], video)

    def test_profile_updates_only_signed_in_account_names(self):
        path = reverse('auth-profile')
        self.assertEqual(self.api.patch(path, {'first_name': 'Learner'}, format='json').status_code, 401)
        self.api.force_authenticate(self.student)
        response = self.api.patch(path, {
            'first_name': 'Learner', 'last_name': 'One', 'email': 'replacement@example.com', 'id': self.other.pk,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.other.refresh_from_db()
        self.assertEqual(self.student.get_full_name(), 'Learner One')
        self.assertEqual(self.student.email, '')
        self.assertEqual(self.other.first_name, '')

    def test_lesson_navigation_does_not_consume_submission_quota(self):
        self.first.published['content']['assessment']['assignment'] = {
            'title': 'Python exercise', 'problem': 'Explain your approach.',
        }
        self.first.save(update_fields=['published'])
        self.api.force_authenticate(self.student)
        for _ in range(12):
            self.assertEqual(self.api.get(self.lesson).status_code, 200)
        response = self.api.post(self.lesson + 'submissions/', {
            'version': self.first.version, 'request_key': str(uuid4()), 'response': 'My completed implementation and evidence.',
        }, format='json')
        self.assertEqual(response.status_code, 201)
