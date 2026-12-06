from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.aicoach.ai_services.ai_manager import AIResponse

from .models import Chapter, Concept, LearningCourse, Module


# These tests cover the AI features themselves, so they run with the master switch on.
@override_settings(AI_FEATURES_ENABLED=True)
class LessonMentorTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = get_user_model().objects.create_user('mentor-learner')
        self.course = LearningCourse.objects.create(slug='mentor-course', title='Mentor course', requires_enrollment=False)
        module = Module.objects.create(number=1, slug='mentor-module', title='Mentor module', course=self.course)
        chapter = Chapter.objects.create(module=module, title='Mentor chapter', position=1)
        self.lesson = Concept.objects.create(chapter=chapter, title='Trees', slug='trees', position=1, version=2,
            published={'content': {
                'concept': {'blocks': [{'type': 'text', 'title': 'Binary trees', 'body': 'Binary trees have at most two children per node.'}]},
                'assessment': {'blocks': [{'type': 'text', 'body': 'Binary trees hidden assessment answer.'}]},
            }}, content={'concept': {'blocks': [{'type': 'text', 'body': 'Binary trees unpublished draft.'}]}})
        self.client = APIClient()

    def ask(self, question='Explain binary trees', version=2):
        return self.client.post('/api/learning/concepts/trees/mentor/', {'question': question, 'version': version}, format='json')

    @patch('apps.learning.mentor.ai_manager.generate_json')
    def test_access_and_version_checked_before_provider(self, generate):
        self.assertEqual(self.ask().status_code, 401)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.ask(version=1).status_code, 409)
        self.course.requires_enrollment = True
        self.course.save(update_fields=['requires_enrollment'])
        self.assertEqual(self.ask().status_code, 404)
        generate.assert_not_called()

    @patch('apps.learning.mentor.ai_manager.generate_json')
    def test_master_switch_keeps_generation_off_even_when_the_mentor_setting_is_on(self, generate):
        self.client.force_authenticate(self.user)
        with self.settings(AI_FEATURES_ENABLED=False, LESSON_MENTOR_AI_ENABLED=True):
            response = self.ask()
        self.assertEqual((response.status_code, response.json()['answer']), (200, ''))
        self.assertTrue(response.json()['sources'])
        generate.assert_not_called()

    @patch('apps.learning.mentor.ai_manager.generate_json')
    def test_disabled_generation_returns_only_published_passages(self, generate):
        self.client.force_authenticate(self.user)
        with self.settings(LESSON_MENTOR_AI_ENABLED=False):
            response = self.ask()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.assertEqual(response.json(), {'answer': '', 'sources': [
            {'section': 'Concept', 'title': 'Binary trees', 'excerpt': 'Binary trees have at most two children per node.'}]})
        generate.assert_not_called()

    @patch('apps.learning.mentor.ai_manager.generate_json')
    def test_generation_uses_only_retrieved_material_and_known_citations(self, generate):
        self.client.force_authenticate(self.user)
        generate.return_value = AIResponse({'answer': 'Consider the children of one node.', 'source_ids': ['1']}, 'fixture', 'fixture')
        with self.settings(LESSON_MENTOR_AI_ENABLED=True):
            self.assertEqual(self.ask('Discuss mitochondria').json(), {'answer': '', 'sources': []})
            self.assertEqual(self.ask().json()['answer'], 'Consider the children of one node.')
            self.assertNotIn('hidden assessment answer', generate.call_args.kwargs['prompt'])
            self.assertNotIn('unpublished draft', generate.call_args.kwargs['prompt'])
            generate.return_value.data['source_ids'] = ['99']
            self.assertEqual(self.ask().json()['answer'], '')
