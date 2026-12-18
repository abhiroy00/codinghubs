import uuid

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.roles import EDUCATORS_GROUP
from apps.batches.models import Batch, BatchMembership
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .models import (AnnouncementRead, Chapter, LearningCourse, LearningNotification,
                     LessonDoubt, Module)


class DiscussionsAnnouncementsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.student = User.objects.create_user('community-student')
        cls.other = User.objects.create_user('community-other')
        cls.teacher = User.objects.create_user('community-teacher')
        cls.admin = User.objects.create_user('community-admin', is_staff=True)
        Group.objects.get_or_create(name=EDUCATORS_GROUP)[0].user_set.add(cls.teacher)
        cls.admin.user_permissions.add(Permission.objects.get(content_type__app_label='learning', codename='answer_lessondoubt'))
        category = CourseCategory.objects.create(name='Community test', slug='community-test')
        cls.sale = Course.objects.create(category=category, name='Community test', slug='community-test')
        cls.course = LearningCourse.objects.create(slug='community-test', title='Community test', commerce_course=cls.sale)
        module = Module.objects.create(number=9123, slug='community-module', title='Module', course=cls.course)
        chapter = Chapter.objects.create(module=module, title='Chapter', position=1)
        cls.lesson = chapter.concepts.create(title='Lesson', slug='community-lesson', position=1,
            version=1, published={'title':'Lesson','content':{}})
        cls.enrollment = Enrollment.objects.create(user=cls.student, course=cls.sale, granted_by=cls.admin)
        cls.batch = Batch.objects.create(course=cls.sale, name='Community batch', mode='online', trainer=cls.teacher)
        cls.membership = BatchMembership.objects.create(batch=cls.batch, enrollment=cls.enrollment, starts_at=timezone.now())

    def setUp(self):
        self.api = APIClient()

    def login(self, user):
        self.api.force_authenticate(user)

    def test_course_doubt_access_follow_bookmark_and_threaded_answers(self):
        self.login(self.student)
        options = self.api.get('/api/learning/discussion-options/')
        self.assertEqual(options.status_code, 200)
        self.assertEqual(options.json()[0]['lessons'][0]['slug'], self.lesson.slug)
        payload = {'request_key': str(uuid.uuid4()), 'kind':'course_doubt', 'category':'python',
                   'course_slug':self.course.slug, 'lesson_slug':self.lesson.slug,
                   'title':'How does this work?', 'question':'Could someone explain this lesson example?'}
        created = self.api.post('/api/learning/discussions/', payload, format='json')
        self.assertEqual(created.status_code, 201)
        doubt_id = created.json()['id']
        doubt = LessonDoubt.objects.get(pk=doubt_id)
        self.assertEqual(doubt.course_id, self.course.pk)
        self.assertEqual(doubt.concept_id, self.lesson.pk)
        self.assertEqual(self.api.post(f'/api/learning/discussions/{doubt_id}/follow/').status_code, 200)
        self.assertEqual(self.api.post(f'/api/learning/discussions/{doubt_id}/bookmark/').status_code, 200)
        first = self.api.post(f'/api/learning/doubts/{doubt_id}/messages/', {'body':'I tried the first example and have another question.'}, format='json')
        self.assertEqual(first.status_code, 201)
        reply = self.api.post(f'/api/learning/doubts/{doubt_id}/messages/', {'body':'Here is a clear explanation for the next step.', 'parent_id':first.json()['id']}, format='json')
        self.assertEqual(reply.status_code, 201)
        self.assertEqual(reply.json()['parent_id'], first.json()['id'])
        self.login(self.other)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{doubt_id}/').status_code, 404)
        unauthorized = {**payload, 'request_key':str(uuid.uuid4()), 'course_slug':'no-such-course'}
        self.assertEqual(self.api.post('/api/learning/discussions/', unauthorized, format='json').status_code, 404)

    def test_community_permissions_reporting_and_accepted_answer(self):
        self.login(self.student)
        response = self.api.post('/api/learning/discussions/', {
            'request_key':str(uuid.uuid4()), 'title':'How do loops work?',
            'question':'I am unsure how a loop updates its counter. @community-other', 'kind':'community', 'category':'general',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        doubt_id = response.json()['id']
        self.assertTrue(LearningNotification.objects.filter(recipient=self.other, kind='mention').exists())
        report = self.api.post(f'/api/learning/discussions/{doubt_id}/report/', {'reason':'other','details':'Needs a moderator look.'}, format='json')
        self.assertEqual(report.status_code, 403)
        self.login(self.other)
        self.assertEqual(self.api.get('/api/learning/discussions/').json()['count'], 1)
        self.assertEqual(self.api.post(f'/api/learning/discussions/{doubt_id}/report/', {'reason':'spam'}, format='json').status_code, 201)
        thread = self.api.post(f'/api/learning/doubts/{doubt_id}/messages/', {'body':'A loop repeats a block while its condition remains true.'}, format='json')
        self.assertEqual(thread.status_code, 201)
        message_id = thread.json()['id']
        self.login(self.student)
        self.assertEqual(self.api.post(f'/api/learning/doubt-messages/{message_id}/accept/').status_code, 200)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{doubt_id}/').json()['status'], 'solved')
        self.assertTrue(LearningNotification.objects.filter(recipient=self.other, message_id=message_id, kind='accepted_answer').exists())

    def test_question_author_can_remove_own_question_but_not_another_users(self):
        self.login(self.student)
        created = self.api.post('/api/learning/discussions/', {
            'request_key':str(uuid.uuid4()), 'title':'Question to remove',
            'question':'I want to remove this question from the community.', 'kind':'community', 'category':'general',
        }, format='json')
        self.assertEqual(created.status_code, 201)
        doubt_id = created.json()['id']
        self.assertTrue(self.api.get(f'/api/learning/doubts/{doubt_id}/').json()['can_delete'])

        self.login(self.other)
        self.assertFalse(self.api.get(f'/api/learning/doubts/{doubt_id}/').json()['can_delete'])
        self.assertEqual(self.api.delete(f'/api/learning/doubts/{doubt_id}/').status_code, 404)

        self.login(self.student)
        self.assertEqual(self.api.delete(f'/api/learning/doubts/{doubt_id}/').status_code, 204)
        doubt = LessonDoubt.objects.get(pk=doubt_id)
        self.assertIsNotNone(doubt.deleted_at)
        self.assertEqual(doubt.deleted_by_id, self.student.pk)
        self.assertEqual(self.api.get('/api/learning/discussions/').json()['count'], 0)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{doubt_id}/').status_code, 404)

    def test_staff_and_assigned_educator_can_remove_questions_with_scope(self):
        self.login(self.student)
        private = self.api.post('/api/learning/discussions/', {
            'request_key':str(uuid.uuid4()), 'title':'Private course question',
            'question':'I need help with this enrolled course question.', 'kind':'course_doubt',
            'course_slug':self.course.slug, 'category':'python',
        }, format='json')
        self.assertEqual(private.status_code, 201)
        doubt_id = private.json()['id']

        self.login(self.other)
        self.assertEqual(self.api.delete(f'/api/learning/doubts/{doubt_id}/').status_code, 404)
        self.login(self.teacher)
        self.assertTrue(self.api.get(f'/api/learning/doubts/{doubt_id}/').json()['can_delete'])
        self.assertEqual(self.api.delete(f'/api/learning/doubts/{doubt_id}/').status_code, 204)

        public = self.api.post('/api/learning/discussions/', {
            'request_key':str(uuid.uuid4()), 'title':'Public question for staff moderation',
            'question':'Staff should be able to moderate public questions.', 'kind':'community', 'category':'general',
        }, format='json')
        self.assertEqual(public.status_code, 201)
        self.login(self.admin)
        self.assertEqual(self.api.delete(f"/api/learning/doubts/{public.json()['id']}/").status_code, 204)

    def test_scoped_announcements_and_read_notifications(self):
        self.login(self.student)
        denied = self.api.post('/api/learning/announcements/', {
            'title':'Unauthorized', 'body':'Students cannot create official announcements.',
            'audience':'course', 'course':self.course.slug,
        }, format='json')
        self.assertIn(denied.status_code, (400, 403, 404))
        self.login(self.teacher)
        published = self.api.post('/api/learning/announcements/', {
            'title':'Batch update', 'body':'Bring your project to the next class.', 'audience':'batch',
            'batch':self.batch.pk, 'is_pinned':True,
        }, format='json')
        self.assertEqual(published.status_code, 201)
        announcement_id = published.json()['id']
        self.assertTrue(LearningNotification.objects.filter(recipient=self.student, announcement_id=announcement_id).exists())
        self.login(self.student)
        listing = self.api.get('/api/learning/announcements/')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json()['results'][0]['id'], announcement_id)
        self.assertEqual(self.api.post(f'/api/learning/announcements/{announcement_id}/').status_code, 204)
        self.assertTrue(AnnouncementRead.objects.filter(announcement_id=announcement_id, user=self.student).exists())
        self.login(self.other)
        self.assertEqual(self.api.get(f'/api/learning/announcements/{announcement_id}/').status_code, 404)
