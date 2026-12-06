from datetime import timedelta
from io import StringIO
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.leads.models import Lead

User = get_user_model()
NO_THROTTLE = {
    'DEFAULT_AUTHENTICATION_CLASSES': ('rest_framework_simplejwt.authentication.JWTAuthentication',),
    'DEFAULT_PERMISSION_CLASSES': ('rest_framework.permissions.IsAuthenticatedOrReadOnly',),
    'DEFAULT_THROTTLE_CLASSES': (),
    'DEFAULT_THROTTLE_RATES': {'anon': '1000/min', 'user': '1000/min'},
}


@override_settings(REST_FRAMEWORK=NO_THROTTLE)
class AdminPanelTests(TestCase):
    def setUp(self):
        cache.clear()  # the login throttle is cache-backed
        self.client = APIClient()
        self.staff = User.objects.create_user('boss', email='boss@example.com', password='S3cure-pass!', is_staff=True)
        self.student = User.objects.create_user('stu', email='stu@example.com', password='S3cure-pass!')
        Lead.objects.create(name='Asha', phone='+919999999999', course='Generative AI | from Laxmi Nagar', source_page='/locations/ai-course-in-laxmi-nagar-delhi/')
        Lead.objects.create(name='=cmd()', phone='+918888888888', mode='demo', source_page='/free-session')

    def login(self, email='boss@example.com', password='S3cure-pass!'):
        return self.client.post('/api/admin/login/', {'email': email, 'password': password}, format='json')

    def auth(self):
        token = self.login().data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_staff_can_log_in_with_email_case_insensitively(self):
        resp = self.login(email='BOSS@Example.com')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('access', resp.data)

    def test_wrong_password_and_non_staff_get_same_401(self):
        bad = self.login(password='nope')
        student = self.login(email='stu@example.com')
        missing = self.login(email='ghost@example.com')
        for r in (bad, student, missing):
            self.assertEqual(r.status_code, 401)
            self.assertEqual(r.data, {'detail': 'Invalid sign-in credentials.'})

    def test_endpoints_require_staff(self):
        self.assertEqual(self.client.get('/api/admin/leads/').status_code, 401)
        token = self.client.post('/api/auth/login/', {'username': 'stu', 'password': 'S3cure-pass!'}, format='json').data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        for url in ('stats', 'leads', 'users', 'enrollments', 'orders', 'courses'):
            self.assertEqual(self.client.get(f'/api/admin/{url}/').status_code, 403, url)

    def test_stats_shape(self):
        self.auth()
        data = self.client.get('/api/admin/stats/').data
        self.assertEqual(data['leads']['total'], 2)
        self.assertEqual(data['leads']['today'], 2)
        self.assertEqual(len(data['leads_per_day']), 14)
        self.assertEqual(data['leads']['by_status']['new'], 2)

    def test_lead_search_filter_and_patch_only_status_and_notes(self):
        self.auth()
        found = self.client.get('/api/admin/leads/', {'q': 'laxmi'}).data
        self.assertEqual(found['count'], 1)
        lead = Lead.objects.get(name='Asha')
        resp = self.client.patch(f'/api/admin/leads/{lead.id}/', {'status': 'contacted', 'notes': 'Called', 'name': 'Hacked'}, format='json')
        self.assertEqual(resp.status_code, 200)
        lead.refresh_from_db()
        self.assertEqual((lead.status, lead.notes, lead.name), ('contacted', 'Called', 'Asha'))
        self.assertEqual(self.client.get('/api/admin/leads/', {'status': 'contacted'}).data['count'], 1)

    def test_csv_export_neutralises_formulas(self):
        self.auth()
        body = self.client.get('/api/admin/leads/export/').content.decode()
        self.assertIn("'=cmd()", body)
        self.assertNotIn(',=cmd()', body)

    def test_public_lead_form_cannot_set_status_or_notes(self):
        resp = APIClient().post('/api/leads/', {'name': 'X Y', 'phone': '+917777777777', 'status': 'converted', 'notes': 'hi'}, format='json')
        self.assertEqual(resp.status_code, 201)
        lead = Lead.objects.get(name='X Y')
        self.assertEqual((lead.status, lead.notes), ('new', ''))

    def test_editing_or_clearing_staff_notes_preserves_demo_preference_and_retry_identity(self):
        public = APIClient()
        tomorrow = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) + timedelta(days=1)
        payload = {
            'name': 'Demo Notes Learner', 'phone': '+919876543210', 'course': 'Generative AI', 'mode': 'demo',
            'demo_date': tomorrow.isoformat(), 'demo_time': '14:30',
        }
        created = public.post('/api/leads/', payload, format='json')
        self.assertEqual(created.status_code, 201)
        lead = Lead.objects.get(pk=created.data['id'])
        preference = lead.notes
        self.assertIn(tomorrow.isoformat(), preference)
        self.assertIn('14:30 IST', preference)
        self.auth()

        for submitted, staff_notes in (
            ('Called; waiting for availability.', 'Called; waiting for availability.'),
            (preference + 'A second call is planned.', 'A second call is planned.'),
            (preference.replace('14:30', '16:00') + 'Updated call summary.', 'Updated call summary.'),
            ('', ''),
        ):
            with self.subTest(submitted=submitted):
                updated = self.client.patch(f'/api/admin/leads/{lead.pk}/', {'notes': submitted}, format='json')
                self.assertEqual(updated.status_code, 200)
                lead.refresh_from_db()
                self.assertEqual(lead.notes, preference + staff_notes)
                self.assertEqual(updated.data['notes'], preference + staff_notes)
                repeated = public.post('/api/leads/', payload, format='json')
                self.assertEqual(repeated.status_code, 200)
                self.assertEqual(set(repeated.data), {'detail', 'duplicate'})
                self.assertTrue(repeated.data['duplicate'])
                self.assertEqual(Lead.objects.filter(name=payload['name']).count(), 1)

    def test_staff_can_clear_notes_on_an_undated_enquiry(self):
        self.auth()
        lead = Lead.objects.get(name='Asha')
        lead.notes = 'Old call summary'
        lead.save(update_fields=['notes'])
        response = self.client.patch(f'/api/admin/leads/{lead.pk}/', {'notes': ''}, format='json')
        self.assertEqual(response.status_code, 200)
        lead.refresh_from_db()
        self.assertEqual(lead.notes, '')


class EnsureAdminCommandTests(TestCase):
    def run_cmd(self, **kwargs):
        out = StringIO()
        call_command('ensure_admin', stdout=out, **kwargs)
        return out.getvalue()

    def test_skips_without_credentials(self):
        with override_env(ADMIN_EMAIL='', ADMIN_PASSWORD=''):
            self.assertIn('skipping', self.run_cmd())
        self.assertFalse(User.objects.exists())

    def test_creates_then_updates_same_user(self):
        self.run_cmd(email='Owner@Example.com', password='first-Pass-1')
        user = User.objects.get(email='owner@example.com')
        self.assertTrue(user.is_staff and user.is_superuser)
        self.assertTrue(user.check_password('first-Pass-1'))
        self.run_cmd(email='owner@example.com', password='second-Pass-2')
        self.assertEqual(User.objects.count(), 1)
        user.refresh_from_db()
        self.assertTrue(user.check_password('second-Pass-2'))


class override_env:
    def __init__(self, **values):
        self.values = values

    def __enter__(self):
        import os
        self.old = {k: os.environ.get(k) for k in self.values}
        os.environ.update(self.values)

    def __exit__(self, *exc):
        import os
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v


@override_settings(REST_FRAMEWORK=NO_THROTTLE)
class ChangePasswordTests(TestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user('boss2', email='boss2@example.com', password='S3cure-pass!', is_staff=True)
        self.client = APIClient()
        self.client.force_authenticate(self.staff)

    def post(self, cur, new):
        return self.client.post('/api/admin/change-password/', {'current_password': cur, 'new_password': new}, format='json')

    def test_changes_password_with_the_right_current_one(self):
        r = self.post('S3cure-pass!', 'An0ther-Strong-pass')
        self.assertEqual(r.status_code, 200, r.content)
        self.staff.refresh_from_db()
        self.assertTrue(self.staff.check_password('An0ther-Strong-pass'))

    def test_wrong_current_weak_new_and_anonymous_are_rejected(self):
        self.assertEqual(self.post('nope', 'An0ther-Strong-pass').status_code, 400)
        self.assertEqual(self.post('S3cure-pass!', '123').status_code, 400)
        self.assertEqual(self.post('S3cure-pass!', 'S3cure-pass!').status_code, 400)
        self.staff.refresh_from_db()
        self.assertTrue(self.staff.check_password('S3cure-pass!'))
        self.assertEqual(APIClient().post('/api/admin/change-password/', {}, format='json').status_code, 401)
        student = User.objects.create_user('stu2', password='S3cure-pass!')
        c = APIClient()
        c.force_authenticate(student)
        self.assertEqual(c.post('/api/admin/change-password/', {'current_password': 'S3cure-pass!', 'new_password': 'An0ther-Strong-pass'}, format='json').status_code, 403)
