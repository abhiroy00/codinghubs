from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection, connections
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Lead


class DemoRegistrationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.payload = {
            'name': 'Test Learner', 'phone': '+919876543210',
            'course': 'Vibe Coding with AI', 'mode': 'demo', 'source_page': '/',
            'email': 'learner@example.com', 'education': 'Graduate',
            'whatsapp_consent': True,
        }

    def test_demo_saves_every_contact_field_and_preference(self):
        response = self.client.post('/api/leads/', self.payload, format='json')
        self.assertEqual(response.status_code, 201)
        lead = Lead.objects.get(pk=response.data['id'])
        self.assertEqual(lead.email, 'learner@example.com')
        self.assertEqual(lead.education, 'Graduate')
        self.assertTrue(lead.whatsapp_consent)
        self.assertEqual(lead.course, 'Vibe Coding with AI')

    def test_existing_contact_forms_need_no_new_fields(self):
        response = self.client.post('/api/leads/', {
            'name': 'Existing Learner', 'phone': '+919876543210', 'mode': 'expert',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        lead = Lead.objects.get(pk=response.data['id'])
        self.assertEqual(lead.email, '')
        self.assertFalse(lead.whatsapp_consent)

    def test_omitted_mode_preserves_existing_expert_default(self):
        payload = {'name': 'Existing Learner', 'phone': '+919876543210'}
        response = self.client.post('/api/leads/', payload, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.get(pk=response.data['id']).mode, Lead.MODE_EXPERT)
        tomorrow = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) + timedelta(days=1)
        scheduled = self.client.post('/api/leads/', {**payload, 'demo_date': tomorrow.isoformat()}, format='json')
        self.assertEqual(scheduled.status_code, 400)
        self.assertEqual(Lead.objects.count(), 1)

    def test_invalid_email_is_rejected_without_creating_a_lead(self):
        response = self.client.post('/api/leads/', {**self.payload, 'email': 'invalid'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.data)
        self.assertFalse(Lead.objects.exists())

    def test_invalid_phone_is_rejected_without_creating_a_lead(self):
        for phone in ('abc', '+11234567890', '1234567890', '98765', '++919876543210'):
            with self.subTest(phone=phone):
                response = self.client.post('/api/leads/', {**self.payload, 'phone': phone}, format='json')
                self.assertEqual(response.status_code, 400)
                self.assertIn('phone', response.data)
        self.assertFalse(Lead.objects.exists())

    def test_indian_phone_formats_share_one_normalized_lead(self):
        for phone in ('9876543210', '+91 98765-43210', '919876543210', '09876543210'):
            response = self.client.post('/api/leads/', {**self.payload, 'phone': phone}, format='json')
            self.assertIn(response.status_code, (200, 201))
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(Lead.objects.get().phone, '+919876543210')

    def test_identical_retry_is_safe_and_does_not_expose_existing_contact(self):
        first = self.client.post('/api/leads/', self.payload, format='json')
        lead = Lead.objects.get(pk=first.data['id'])
        lead.notes = 'Counsellor has already contacted this learner.'
        lead.save(update_fields=['notes'])
        repeated = self.client.post('/api/leads/', self.payload, format='json')
        self.assertEqual(repeated.status_code, 200)
        self.assertEqual(set(repeated.data), {'detail', 'duplicate'})
        self.assertTrue(repeated.data['duplicate'])
        self.assertEqual(Lead.objects.count(), 1)
        lead.refresh_from_db()
        self.assertEqual(lead.notes, 'Counsellor has already contacted this learner.')

    def test_new_course_mode_attribution_or_contact_is_preserved(self):
        for payload in (
            self.payload,
            {**self.payload, 'course': 'Python'},
            {**self.payload, 'mode': 'expert'},
            {**self.payload, 'utm_source': 'another-campaign'},
            {**self.payload, 'email': 'another@example.com'},
        ):
            response = self.client.post('/api/leads/', payload, format='json')
            self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 5)

    def test_same_enquiry_after_twenty_four_hours_creates_a_new_lead(self):
        self.client.post('/api/leads/', self.payload, format='json')
        Lead.objects.update(created_at=timezone.now() - timedelta(hours=25))
        response = self.client.post('/api/leads/', self.payload, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 2)

    def test_demo_preferences_reach_admin_notes_without_claiming_a_booking(self):
        tomorrow = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) + timedelta(days=1)
        response = self.client.post('/api/leads/', {
            **self.payload, 'demo_date': tomorrow.isoformat(), 'demo_time': '14:30',
            'notes': 'This client text must never overwrite staff notes.',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        lead = Lead.objects.get(pk=response.data['id'])
        self.assertIn(tomorrow.isoformat(), lead.notes)
        self.assertIn('14:30 IST', lead.notes)
        self.assertIn('pending confirmation', lead.notes)
        self.assertNotIn('client text', lead.notes)
        self.assertNotIn('notes', response.data)
        self.assertNotIn('demo_date', response.data)
        self.assertNotIn('demo_time', response.data)

    def test_dated_demo_retry_preserves_notes_and_different_preferences(self):
        tomorrow = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) + timedelta(days=1)
        payload = {**self.payload, 'demo_date': tomorrow.isoformat(), 'demo_time': '14:30'}
        self.client.post('/api/leads/', payload, format='json')
        lead = Lead.objects.get()
        original = lead.notes
        lead.notes += 'Counsellor follow-up: ask about availability.'
        lead.save(update_fields=['notes'])
        duplicate = self.client.post('/api/leads/', payload, format='json')
        self.assertEqual(duplicate.status_code, 200)
        lead.refresh_from_db()
        self.assertEqual(lead.notes, original + 'Counsellor follow-up: ask about availability.')
        for preference in (
            {'demo_date': tomorrow.isoformat(), 'demo_time': '16:00'},
            {'demo_date': (tomorrow + timedelta(days=1)).isoformat(), 'demo_time': '14:30'},
            {'demo_date': tomorrow.isoformat()},
            {},
        ):
            response = self.client.post('/api/leads/', {**self.payload, **preference}, format='json')
            self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 5)

    def test_invalid_demo_preferences_are_rejected(self):
        today = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata'))
        tomorrow = (today + timedelta(days=1)).isoformat()
        for fields in (
            {'demo_date': today.isoformat()},
            {'demo_date': (today - timedelta(days=1)).isoformat()},
            {'demo_date': 'not-a-date'},
            {'demo_date': tomorrow, 'demo_time': '25:00'},
            {'demo_time': '14:30'},
            {'mode': 'expert', 'demo_date': tomorrow},
            {'mode': 'expert', 'demo_time': '14:30'},
        ):
            with self.subTest(fields=fields):
                response = self.client.post('/api/leads/', {**self.payload, **fields}, format='json')
                self.assertEqual(response.status_code, 400)
        self.assertFalse(Lead.objects.exists())

    def test_demo_date_uses_india_day_even_when_server_timezone_is_overridden(self):
        from datetime import datetime, timezone as datetime_timezone

        # At 20:00 UTC it is already the following day in India.
        with timezone.override('UTC'), patch('apps.leads.serializers.timezone.now', return_value=datetime(2026, 11, 30, 20, tzinfo=datetime_timezone.utc)):
            today_in_india = self.client.post('/api/leads/', {**self.payload, 'demo_date': '2026-12-01'}, format='json')
            tomorrow_in_india = self.client.post('/api/leads/', {**self.payload, 'demo_date': '2026-12-02'}, format='json')
        self.assertEqual(today_in_india.status_code, 400)
        self.assertEqual(tomorrow_in_india.status_code, 201)

    def test_staff_can_read_and_export_registration_details(self):
        created = self.client.post('/api/leads/', self.payload, format='json')
        staff = get_user_model().objects.create_user('demo-staff', is_staff=True)
        self.client.force_authenticate(staff)
        response = self.client.get(f"/api/admin/leads/{created.data['id']}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['email'], self.payload['email'])
        self.assertTrue(response.data['whatsapp_consent'])
        exported = self.client.get('/api/admin/leads/export/')
        self.assertEqual(exported.status_code, 200)
        self.assertIn('learner@example.com', exported.content.decode())


@skipUnless(connection.vendor == 'postgresql', 'Concurrent advisory lock behavior requires PostgreSQL.')
class ConcurrentLeadTests(TransactionTestCase):
    def test_simultaneous_identical_enquiries_create_one_row(self):
        cache.clear()
        barrier = Barrier(2)
        payload = {'name': 'Concurrent Learner', 'phone': '+919876543210', 'course': 'Python', 'mode': 'demo'}

        def submit():
            try:
                barrier.wait(timeout=10)
                response = APIClient().post('/api/leads/', payload, format='json')
                return response.status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(lambda _: submit(), range(2)))
        self.assertEqual(sorted(statuses), [200, 201])
        self.assertEqual(Lead.objects.count(), 1)
