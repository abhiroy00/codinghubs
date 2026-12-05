from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken


class SessionTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = get_user_model().objects.create_user(
            username='learner', email='learner@example.com', password='Existing-password-714!',
        )

    def post(self, name, payload):
        return self.client.post(reverse(name), payload, format='json')

    def test_rotation_and_idempotent_logout(self):
        original = str(RefreshToken.for_user(self.user))
        rotated = self.post('auth-refresh', {'refresh': original})
        self.assertEqual(rotated.status_code, 200)
        self.assertEqual(self.post('auth-refresh', {'refresh': original}).status_code, 401)
        refresh = rotated.data['refresh']
        for _ in range(2):
            self.assertEqual(self.post('auth-logout', {'refresh': refresh}).status_code, 204)
        self.assertEqual(self.post('auth-refresh', {'refresh': refresh}).status_code, 401)

    @override_settings(
        SITE_URL='https://learn.example.com',
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    )
    def test_password_reset_link_is_single_use_and_invalidates_old_tokens(self):
        old = RefreshToken.for_user(self.user)
        anonymous = self.post('auth-password-reset', {'email': 'missing@example.com'})
        requested = self.post('auth-password-reset', {'email': self.user.email})
        self.assertEqual(requested.status_code, 202)
        self.assertEqual(anonymous.data, requested.data)
        self.assertEqual(len(mail.outbox), 1)
        link = next(line for line in mail.outbox[0].body.splitlines() if line.startswith('https://'))
        self.assertEqual(urlsplit(link).netloc, 'learn.example.com')
        parts = parse_qs(urlsplit(link).fragment)
        payload = {'uid': parts['uid'][0], 'token': parts['token'][0], 'password': 'New-password-648!'}
        self.assertEqual(self.post('auth-password-reset-confirm', payload).status_code, 204)
        self.assertEqual(self.post('auth-password-reset-confirm', payload).status_code, 400)
        self.assertEqual(self.post('auth-refresh', {'refresh': str(old)}).status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {old.access_token}')
        self.assertEqual(self.client.get(reverse('auth-profile')).status_code, 401)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(payload['password']))

    def test_profile_reports_live_roles_without_granting_staff_access(self):
        self.assertEqual(self.client.get(reverse('auth-profile')).status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {RefreshToken.for_user(self.user).access_token}')
        path = reverse('auth-profile')
        self.assertEqual(self.client.get(path).data['roles'], ['student'])
        self.user.groups.add(Group.objects.create(name='Educators'))
        self.assertEqual(self.client.get(path).data['roles'], ['student', 'educator'])
        self.assertEqual(self.client.get('/api/admin/stats/').status_code, 403)
        self.user.is_staff = True
        self.user.save(update_fields=['is_staff'])
        self.assertEqual(self.client.get(path).data['roles'], ['student', 'educator', 'staff'])
        self.assertEqual(self.client.get('/api/admin/stats/').status_code, 200)
