from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import LearningBanner, LearningCourse


class LearningBannerTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.staff = get_user_model().objects.create_superuser('banner-editor')
        cls.learner = get_user_model().objects.create_user('banner-learner')
        cls.course = LearningCourse.objects.create(slug='banner-python', title='Python', category='Coding', summary='Learn Python')
        cls.archived = LearningCourse.objects.create(slug='banner-archived', title='Archived', category='Coding', summary='Archived', is_active=False)

    def setUp(self):
        self.api = APIClient()

    def values(self, **changes):
        return {'headline': 'Build your next skill', 'photo_url': 'https://images.example.org/learning.jpg',
                'photo_alt': 'A learner working at a laptop', 'destination': 'catalog', 'display_order': 0, **changes}

    def banner(self, **changes):
        row = LearningBanner(**self.values(**changes))
        row.full_clean()
        row.save()
        return row

    def test_public_read_only_feed_hides_drafts_and_publishes_live_edits(self):
        draft = self.banner()
        self.assertEqual(self.api.get('/api/learning/banners/').json(), [])
        draft.is_published = True
        draft.save()
        response = self.api.get('/api/learning/banners/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json()[0]['headline'], 'Build your next skill')
        draft.headline = 'Practice every day'
        draft.save()
        self.assertEqual(self.api.get('/api/learning/banners/').json()[0]['headline'], 'Practice every day')
        draft.is_published = False
        draft.save()
        self.assertEqual(self.api.get('/api/learning/banners/').json(), [])
        self.assertIn(self.api.post('/api/learning/banners/', self.values(), format='json').status_code, [401, 403, 405])

    def test_order_is_admin_controlled_and_ties_are_stable(self):
        second = self.banner(headline='Second', display_order=2, is_published=True)
        first = self.banner(headline='First', display_order=1, is_published=True)
        third = self.banner(headline='Third', display_order=2, is_published=True)
        self.assertEqual([row['id'] for row in self.api.get('/api/learning/banners/').json()], [first.pk, second.pk, third.pk])

    def test_course_destinations_are_typed_and_deactivated_courses_disappear(self):
        row = self.banner(destination='course', course=self.course, is_published=True)
        payload = self.api.get('/api/learning/banners/').json()[0]
        self.assertEqual(payload['destination'], 'course')
        self.assertEqual(payload['course_slug'], self.course.slug)
        self.assertNotIn('url', payload)
        self.course.is_active = False
        self.course.save()
        self.assertEqual(self.api.get('/api/learning/banners/').json(), [])
        row.is_published = False
        row.full_clean()  # Archived targets can still be unpublished/maintained as drafts.

    def test_validation_rejects_insecure_photos_missing_alt_and_unapproved_routes(self):
        for changes in [
            {'photo_url': 'http://images.example.org/photo.jpg'}, {'photo_url': 'https://user:secret@images.example.org/photo.jpg'},
            {'photo_url': 'javascript:alert(1)'}, {'photo_alt': ''}, {'photo_alt': '   '},
            {'headline': 'x' * 65}, {'headline': '   '}, {'destination': 'https://evil.example.org'},
            {'destination': 'course'}, {'destination': 'course', 'course': self.archived, 'is_published': True},
            {'destination': 'catalog', 'course': self.course}, {'display_order': -1},
        ]:
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                self.banner(**changes)
        self.assertFalse(LearningBanner.objects.exists())

    def test_database_constraints_prevent_untyped_or_mismatched_destinations(self):
        for changes in [{'destination': 'external'}, {'destination': 'course'}, {'destination': 'catalog', 'course': self.course}]:
            with self.subTest(changes=changes), self.assertRaises(IntegrityError), transaction.atomic():
                LearningBanner.objects.create(**self.values(**changes))

    @override_settings(STORAGES={
        'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
        'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
    })
    def test_existing_admin_controls_publish_edit_unpublish_and_audit(self):
        self.client.force_login(self.staff)
        payload = self.values(is_published='on', course='')
        created = self.client.post('/admin/learning/learningbanner/add/', {**payload, '_save': 'Save'})
        self.assertEqual(created.status_code, 302)
        row = LearningBanner.objects.get()
        self.assertTrue(row.is_published)
        changed = self.client.post(f'/admin/learning/learningbanner/{row.pk}/change/', {
            **payload, 'headline': 'Your next project starts here', 'display_order': 3, '_save': 'Save'})
        self.assertEqual(changed.status_code, 302)
        row.refresh_from_db()
        self.assertEqual(row.display_order, 3)
        self.assertEqual(row.headline, 'Your next project starts here')
        unpublished = {**payload, '_save': 'Save'}
        unpublished.pop('is_published')
        self.assertEqual(self.client.post(f'/admin/learning/learningbanner/{row.pk}/change/', unpublished).status_code, 302)
        self.assertEqual(self.api.get('/api/learning/banners/').json(), [])
        self.assertEqual(LogEntry.objects.filter(user=self.staff, object_id=str(row.pk), content_type__model='learningbanner').count(), 3)
        self.client.force_login(self.learner)
        self.assertIn(self.client.get(f'/admin/learning/learningbanner/{row.pk}/change/').status_code, [302, 403])
