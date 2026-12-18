import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.roles import EDUCATORS_GROUP
from apps.batches.models import Batch, BatchMembership
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .models import (Chapter, Concept, DoubtMessage, DoubtMessageVote, LearningCourse,
                     LearningNotification, LessonDoubt, DoubtReply, Module, VideoNote)


class LessonDoubtTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.learner = User.objects.create_user('doubt-learner')
        cls.other = User.objects.create_user('doubt-other')
        cls.staff = User.objects.create_user('doubt-staff', is_staff=True)
        cls.reviewer = User.objects.create_user('doubt-reviewer', is_staff=True)
        cls.viewer = User.objects.create_user('doubt-viewer', is_staff=True)
        cls.teacher = User.objects.create_user('doubt-teacher')
        cls.other_teacher = User.objects.create_user('doubt-other-teacher')
        group, _ = Group.objects.get_or_create(name=EDUCATORS_GROUP)
        group.user_set.add(cls.teacher, cls.other_teacher)
        cls.reviewer.user_permissions.add(Permission.objects.get(content_type__app_label='learning', codename='answer_lessondoubt'))
        cls.viewer.user_permissions.add(Permission.objects.get(content_type__app_label='learning', codename='view_lessondoubt'))
        category = CourseCategory.objects.create(name='Doubt course', slug='doubt-course')
        cls.sale = Course.objects.create(category=category, name='Doubt course', slug='doubt-course')
        cls.course = LearningCourse.objects.create(slug='doubt-course', title='Doubt course', commerce_course=cls.sale)
        module = Module.objects.create(number=9000, slug='doubt-module', title='Foundations', course=cls.course)
        chapter = Chapter.objects.create(module=module, title='Basics', position=1)
        cls.concept = Concept.objects.create(chapter=chapter, title='First program', slug='doubt-first', position=1,
                                            version=1, published={'title': 'Published first program', 'content': {}})
        cls.draft = Concept.objects.create(chapter=chapter, title='Draft', slug='doubt-draft', position=2)
        cls.batch = Batch.objects.create(course=cls.sale, name='Doubt batch', mode='online', trainer=cls.teacher)
        cls.enrollment = Enrollment.objects.create(user=cls.learner, course=cls.sale, granted_by=cls.reviewer)
        cls.membership = BatchMembership.objects.create(batch=cls.batch, enrollment=cls.enrollment, starts_at=timezone.now() - timedelta(days=1))

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.api = APIClient()
        self.path = '/api/learning/concepts/doubt-first/doubts/'

    def ask(self, **changes):
        payload = {'request_key': str(uuid.uuid4()), 'version': 1, 'question': 'Why does this program print the quoted message?'}
        payload.update(changes)
        return self.api.post(self.path, payload, format='json')

    def auth(self, user=None):
        self.api.force_authenticate(user or self.learner)

    def answer(self, pk, **changes):
        payload = {'reply_version': 0, 'answer': 'The print function displays the string argument you pass to it.'}
        payload.update(changes)
        return self.api.post(f'/api/learning/doubts/{pk}/', payload, format='json')

    def test_login_publication_and_course_access_are_required(self):
        self.assertEqual(self.ask().status_code, 401)
        self.auth()
        self.assertEqual(self.api.post('/api/learning/concepts/doubt-draft/doubts/', {'version': 1, 'request_key': str(uuid.uuid4()), 'question': 'A sufficiently long question'}, format='json').status_code, 404)
        self.assertEqual(self.api.get('/api/learning/concepts/doubt-draft/doubts/').status_code, 404)
        self.course.requires_enrollment = True
        self.course.save()
        self.auth(self.other)
        self.assertEqual(self.ask().status_code, 404)
        self.assertEqual(self.api.get(self.path).status_code, 404)

    def test_question_is_learner_scoped_with_immutable_context(self):
        self.auth()
        response = self.ask()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['title'], 'Published first program')
        self.assertEqual(response.json()['answer'], '')
        self.assertEqual(response.json()['reply_version'], 0)
        self.assertIn('no-store', response['Cache-Control'])
        pk = response.json()['id']
        self.auth(self.other)
        self.assertEqual(self.api.get(self.path).json()['count'], 0)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{pk}/').status_code, 404)
        self.auth()
        self.assertEqual(self.api.get(f'/api/learning/doubts/{pk}/').status_code, 200)
        self.assertEqual(self.answer(pk).status_code, 403)

    def test_question_validation_stale_version_and_idempotency(self):
        self.auth()
        for changes in [{'question': 'short'}, {'question': 'x' * 2001}, {'answer': 'Cannot set an answer'}, {'user': self.other.pk}, {'request_key': 'invalid'}]:
            self.assertEqual(self.ask(**changes).status_code, 400)
        self.assertEqual(self.ask(version=2).status_code, 409)
        key = str(uuid.uuid4())
        created = self.ask(request_key=key)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.ask(request_key=key).status_code, 200)
        self.assertEqual(self.ask(request_key=key, question='A different question using the same request key').status_code, 409)
        self.assertEqual(LessonDoubt.objects.count(), 1)

    def test_staff_requires_explicit_permissions_and_replies_have_history(self):
        self.auth()
        pk = self.ask().json()['id']
        self.auth(self.staff)
        self.assertEqual(self.api.get('/api/learning/doubts/review/').status_code, 403)
        self.assertEqual(self.answer(pk).status_code, 403)
        self.auth(self.viewer)
        self.assertEqual(self.api.get('/api/learning/doubts/review/').json()['count'], 1)
        self.assertEqual(self.answer(pk).status_code, 403)
        self.auth(self.reviewer)
        first = self.answer(pk)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json()['reply_version'], 1)
        self.assertEqual(self.answer(pk).status_code, 409)
        self.assertEqual(self.answer(pk, reply_version=1, answer='Another example: print(2 + 3) displays the number five.').status_code, 200)
        self.assertEqual(list(DoubtReply.objects.order_by('version').values_list('version', flat=True)), [1, 2])
        self.auth()
        detail = self.api.get(f'/api/learning/doubts/{pk}/').json()
        self.assertEqual(detail['reply_version'], 2)
        self.assertEqual(len(detail['replies']), 2)

    def test_educator_queue_and_reply_require_assignment_at_question_time(self):
        self.auth()
        pk = self.ask().json()['id']
        self.auth(self.other_teacher)
        self.assertEqual(self.api.get('/api/learning/doubts/review/').json()['count'], 0)
        self.assertEqual(self.answer(pk).status_code, 404)
        self.auth(self.teacher)
        self.assertEqual(self.api.get('/api/learning/doubts/review/').json()['results'][0]['id'], pk)
        self.assertEqual(self.answer(pk).status_code, 200)
        self.membership.starts_at = timezone.now() + timedelta(days=1)
        self.membership.save()
        self.assertEqual(self.api.get('/api/learning/doubts/review/').json()['count'], 0)
        self.assertEqual(self.answer(pk, reply_version=1).status_code, 404)

    def test_self_reply_and_invalid_reply_payload_are_rejected(self):
        self.auth(self.reviewer)
        pk = self.ask().json()['id']
        self.assertEqual(self.answer(pk).status_code, 403)
        self.auth()
        pk = self.ask().json()['id']
        self.auth(self.reviewer)
        for changes in [{'answer': 'short'}, {'answer': 'x' * 4001}, {'answered_by': self.learner.pk}, {'reply_version': -1}]:
            self.assertEqual(self.answer(pk, **changes).status_code, 400)
        self.assertFalse(DoubtReply.objects.exists())

    def test_old_lesson_question_and_all_question_pages_remain_available(self):
        self.auth()
        for index in range(11):
            LessonDoubt.objects.create(user=self.learner, concept=self.concept, concept_version=1, lesson_title='Old title', question=f'Question number {index} about the code', request_key=uuid.uuid4())
        self.concept.version = 2
        self.concept.save()
        first = self.api.get(self.path).json()
        second = self.api.get(self.path + '?page=2').json()
        self.assertEqual(first['count'], 11)
        self.assertEqual(len(first['results']), 10)
        self.assertEqual(len(second['results']), 1)
        self.assertFalse(first['results'][0]['is_current_version'])

    def test_replies_remain_private_after_enrollment_revocation(self):
        self.auth()
        pk = self.ask().json()['id']
        self.course.requires_enrollment = True
        self.course.save()
        self.enrollment.revoked_at = timezone.now()
        self.enrollment.save()
        self.assertEqual(self.api.get(self.path).status_code, 404)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{pk}/').status_code, 404)

    def test_staff_admin_uses_audited_answers_and_rejects_stale_forms(self):
        from django.contrib.admin.models import LogEntry
        from django.test import override_settings
        self.auth()
        pk = self.ask().json()['id']
        self.client.force_login(self.reviewer)
        route = f'/admin/learning/lessondoubt/{pk}/change/'
        storage = {'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
                   'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}}
        with override_settings(STORAGES=storage):
            form = self.client.get(route)
            self.assertEqual(form.status_code, 200)
            self.assertContains(form, 'expected_reply_version')
            saved = self.client.post(route, {'answer': 'A staff explanation saved from the existing Django admin inbox.',
                                            'expected_reply_version': 0, '_save': 'Save'})
            self.assertEqual(saved.status_code, 302)
            self.assertEqual(DoubtReply.objects.get().reviewer_id, self.reviewer.pk)
            self.assertTrue(LogEntry.objects.filter(user=self.reviewer, object_id=str(pk)).exists())
            stale = self.client.post(route, {'answer': 'A stale answer must not overwrite the newer explanation.',
                                            'expected_reply_version': 0, '_save': 'Save'})
            self.assertEqual(stale.status_code, 200)
            self.assertContains(stale, 'another reviewer')
            self.assertEqual(DoubtReply.objects.count(), 1)

    def test_private_and_public_discussion_threads_followups_votes_pins_and_notices(self):
        self.auth()
        private = self.ask(title='Private question', visibility='private')
        self.assertEqual(private.status_code, 201)
        private_id = private.json()['id']
        self.assertEqual(DoubtMessage.objects.filter(doubt_id=private_id).count(), 1)
        self.assertEqual(LearningNotification.objects.filter(recipient=self.teacher).count(), 1)

        self.auth(self.other)
        self.assertEqual(self.api.get('/api/learning/discussions/').json()['count'], 0)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{private_id}/messages/').status_code, 404)
        self.auth()
        self.assertEqual(self.api.post(f'/api/learning/doubts/{private_id}/messages/', {'body': 'I tried the example and still need help.'}, format='json').status_code, 201)
        self.assertEqual(LearningNotification.objects.filter(recipient=self.teacher).count(), 2)

        self.auth(self.teacher)
        answer = self.answer(private_id)
        self.assertEqual(answer.status_code, 200)
        self.assertEqual(LearningNotification.objects.filter(recipient=self.learner).count(), 1)
        messages = self.api.get(f'/api/learning/doubts/{private_id}/messages/').json()['results']
        official = next(message for message in messages if message['author_role'] == 'educator')
        pinned = self.api.post(f"/api/learning/doubt-messages/{official['id']}/pin/", {'is_pinned': True}, format='json')
        self.assertEqual(pinned.status_code, 200)
        self.assertTrue(pinned.json()['is_pinned'])
        self.auth()
        vote_path = f"/api/learning/doubt-messages/{official['id']}/vote/"
        self.assertEqual(self.api.post(vote_path).status_code, 200)
        self.assertEqual(self.api.post(vote_path).json()['helpful_count'], 1)
        self.assertEqual(DoubtMessageVote.objects.filter(message_id=official['id']).count(), 1)

        public = self.ask(title='Public question', visibility='public')
        self.assertEqual(public.status_code, 201)
        self.auth(self.other)
        visible = self.api.get('/api/learning/discussions/').json()
        self.assertEqual(visible['count'], 1)
        self.assertEqual(visible['results'][0]['id'], public.json()['id'])
        public_reply = self.api.post(f"/api/learning/doubts/{public.json()['id']}/messages/", {'body': 'I used this approach on a small project and it worked well.'}, format='json')
        self.assertEqual(public_reply.status_code, 201)
        self.assertEqual(public_reply.json()['author_role'], 'student')
        self.assertEqual(LearningNotification.objects.filter(recipient=self.learner).count(), 2)
        self.assertEqual(self.api.get(f"/api/learning/doubts/{private_id}/").status_code, 404)

    def test_legacy_api_clients_keep_private_visibility_without_a_choice(self):
        self.auth()
        created = self.ask()
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()['visibility'], 'private')

    def test_educator_inbox_filters_and_notification_read_scope(self):
        self.auth()
        created = self.ask(title='Filterable question')
        doubt_id = created.json()['id']
        self.auth(self.other_teacher)
        self.assertEqual(self.api.get('/api/learning/doubts/review/').json()['count'], 0)
        self.assertEqual(self.api.get('/api/learning/doubt-notifications/').json()['count'], 0)
        self.auth(self.teacher)
        queue = self.api.get('/api/learning/doubts/review/?q=Filterable&status=open&course=doubt-course&lesson=doubt-first')
        self.assertEqual(queue.status_code, 200)
        self.assertEqual(queue.json()['count'], 1)
        notice = self.api.get('/api/learning/doubt-notifications/').json()['results'][0]
        self.assertEqual(self.api.post(f"/api/learning/doubt-notifications/{notice['id']}/read/").status_code, 204)
        self.assertIsNotNone(LearningNotification.objects.get(pk=notice['id']).read_at)
        self.auth(self.other)
        self.assertEqual(self.api.post(f"/api/learning/doubt-notifications/{notice['id']}/read/").status_code, 404)
        self.assertEqual(self.api.get(f'/api/learning/doubts/{doubt_id}/messages/').status_code, 404)

    def test_dynamic_course_module_options_and_server_module_validation(self):
        self.auth()
        options = self.api.get('/api/learning/discussion-options/')
        self.assertEqual(options.status_code, 200)
        course = next(row for row in options.json() if row['slug'] == self.course.slug)
        self.assertEqual(course['modules'][0]['slug'], 'doubt-module')
        self.assertEqual(course['modules'][0]['lessons'][0]['slug'], 'doubt-first')
        payload = {'request_key': str(uuid.uuid4()), 'kind': 'course_doubt', 'category': 'python',
                   'course_slug': self.course.slug, 'module_slug': 'doubt-module', 'title': 'Course module question',
                   'question': 'How should I organize this module topic in a small Python project?'}
        created = self.api.post('/api/learning/discussions/', payload, format='json')
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()['module']['slug'], 'doubt-module')
        self.assertEqual(self.api.get('/api/learning/discussions/?module=doubt-module').json()['count'], 1)
        payload.update(request_key=str(uuid.uuid4()), module_slug='missing-module')
        self.assertEqual(self.api.post('/api/learning/discussions/', payload, format='json').status_code, 404)

    def test_saved_discussion_is_idempotent_private_notebook_item_with_return_link(self):
        self.auth()
        doubt = self.ask(title='Notebook saved question')
        doubt_id = doubt.json()['id']
        first = self.api.post('/api/learning/notebook/', {'discussion_id': doubt_id}, format='json')
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first.json()['discussion_id'], doubt_id)
        self.assertEqual(first.json()['source_url'], f'/lms/discussions?doubt={doubt_id}')
        second = self.api.post('/api/learning/notebook/', {'discussion_id': doubt_id}, format='json')
        self.assertEqual(second.status_code, 200)
        self.assertEqual(VideoNote.objects.filter(user=self.learner, discussion_id=doubt_id).count(), 1)
        self.assertTrue(self.api.get('/api/learning/notebook/').json()['results'][0]['discussion_id'])
        self.auth(self.other)
        self.assertEqual(self.api.post('/api/learning/notebook/', {'discussion_id': doubt_id}, format='json').status_code, 404)
