import json
import re
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import OperationalError
from django.test import TestCase
from django.urls import resolve, reverse
from rest_framework.test import APIClient


class FoundationTests(TestCase):
    def test_readiness_queries_database_and_prevents_caching(self):
        response = self.client.get(reverse('database-readiness'))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'status': 'ready'})
        self.assertIn('no-store', response['Cache-Control'])

    @patch('apps.foundation.views.connection.cursor', side_effect=OperationalError('private connection details'))
    def test_readiness_returns_generic_error_on_database_failure(self, cursor):
        with self.assertLogs('apps.foundation.views', level='WARNING') as logs:
            response = self.client.get(reverse('database-readiness'))
        cursor.assert_called_once()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {'status': 'unavailable'})
        self.assertNotIn('private connection details', '\n'.join(logs.output))
        self.assertIn('no-store', response['Cache-Control'])

    def test_schema_is_available_and_routes_resolve(self):
        response = self.client.get(reverse('foundation-schema'))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/json')
        document = json.loads(b''.join(response.streaming_content))
        self.assertEqual(document['openapi'], '3.0.3')
        for path in document['paths']:
            with self.subTest(path=path):
                sample_path = path.replace('{submission_id}', '00000000-0000-0000-0000-000000000001')
                sample_path = sample_path.replace('{doubt_id}', '00000000-0000-0000-0000-000000000001')
                sample_path = re.sub(r'\{[^}]+\}', '1', sample_path)
                self.assertIsNotNone(resolve(sample_path).url_name)

    def test_student_client_can_log_in_refresh_and_read_own_profile(self):
        user = get_user_model().objects.create_user(
            username='foundation-learner', password='foundation-test-password',
        )
        client = APIClient()
        self.assertEqual(client.get(reverse('auth-me')).status_code, 401)
        login = client.post(reverse('auth-login'), {
            'username': user.username,
            'password': 'foundation-test-password',
        }, format='json')
        self.assertEqual(login.status_code, 200)
        self.assertIn('access', login.json())

        refresh = client.post(reverse('auth-refresh'), {'refresh': login.json()['refresh']}, format='json')
        self.assertEqual(refresh.status_code, 200)
        self.assertIn('refresh', refresh.json())
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh.json()['access']}")
        profile = client.get(reverse('auth-me'))
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()['id'], user.pk)
