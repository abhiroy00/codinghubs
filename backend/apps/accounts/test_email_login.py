from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient


User = get_user_model()


class EmailLoginTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='learner', email='Student@example.com', password='Strong-pass-123',
        )

    def login(self, identifier, password='Strong-pass-123', **extra):
        return self.client.post('/api/auth/login/', {
            'username': identifier, 'password': password, **extra,
        }, format='json')

    def test_email_and_username_return_the_same_native_account(self):
        for identifier in ['learner', 'Student@example.com', ' STUDENT@EXAMPLE.COM ']:
            with self.subTest(identifier=identifier):
                response = self.login(identifier)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data['user']['id'], self.user.pk)
                self.assertIn('refresh', response.data)
                self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
                self.assertEqual(self.client.get('/api/auth/me/').data['id'], self.user.pk)
                self.client.credentials()
        self.assertEqual(User.objects.count(), 1)

    def test_browser_email_login_restores_the_same_account(self):
        self.client.credentials(HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        response = self.login('student@example.com', persistent=True)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('refresh', response.data)
        self.assertIn('ch_session', response.cookies)
        restored = self.client.post('/api/auth/session/', {}, format='json')
        self.assertEqual(restored.data['user']['id'], self.user.pk)

    def test_unknown_wrong_password_and_inactive_are_rejected_identically(self):
        unknown = self.login('unknown@example.com')
        wrong = self.login('student@example.com', 'incorrect')
        self.user.is_active = False
        self.user.save(update_fields=['is_active'])
        inactive = self.login('student@example.com')
        for response in [unknown, wrong, inactive]:
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.data, unknown.data)

    def test_ambiguous_email_does_not_choose_or_merge_accounts(self):
        User.objects.create_user(username='other', email='student@example.com', password='Different-pass-123')
        self.assertEqual(self.login('student@example.com').status_code, 401)
        self.assertEqual(self.login('student@example.com', 'Different-pass-123').status_code, 401)
        self.assertEqual(self.login('learner').status_code, 200)
        self.assertEqual(User.objects.count(), 2)

    def test_existing_username_takes_precedence_over_another_accounts_email(self):
        owner = User.objects.create_user(username='student@example.com', email='owner@example.com', password='Owner-pass-123')
        self.assertEqual(self.login('student@example.com').status_code, 401)
        response = self.login('student@example.com', 'Owner-pass-123')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['user']['id'], owner.pk)
