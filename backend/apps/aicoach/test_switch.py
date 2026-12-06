from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import AnswerEvaluation


class AISwitchTests(TestCase):
    def test_ai_coach_endpoints_are_unavailable_by_default(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user('learner'))
        for method, url in (('post', '/api/ai/evaluate-answer/'), ('get', '/api/ai/evaluate-answer/history/'),
                            ('post', '/api/ai/mock-interview/start/'), ('get', '/api/ai/resume/history/'),
                            ('post', '/api/ai/job-matcher/analyze/')):
            response = getattr(client, method)(url, {}, format='json')
            self.assertEqual((response.status_code, response.json()), (404, {'detail': 'This feature is not available.'}), url)
        self.assertFalse(AnswerEvaluation.objects.exists())
