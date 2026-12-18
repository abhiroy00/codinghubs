from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Chapter, Concept, LearningDay, Module, Progress


class NotesSyncTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.learner = get_user_model().objects.create_user('notes-learner')
        self.other = get_user_model().objects.create_user('notes-other')
        module = Module.objects.create(number=9900, slug='notes-foundations', title='Foundations')
        chapter = Chapter.objects.create(module=module, title='Notes', position=1)
        self.lesson = Concept.objects.create(chapter=chapter, title='Saving notes', slug='saving-notes', position=1,
                                             version=2, published={'title': 'Saving notes', 'content': {}})
        self.api = APIClient()
        self.api.force_authenticate(self.learner)
        self.path = '/api/learning/concepts/saving-notes/progress/'

    def save(self, **values):
        return self.api.patch(self.path, {'version': 2, 'notes': 'Offline draft', 'expected_notes': 'Earlier account note', **values}, format='json')

    def test_fresh_notes_snapshot_succeeds_without_saving_comparison_metadata(self):
        row = Progress.objects.create(user=self.learner, concept=self.lesson, version=2, notes='Earlier account note', bookmark=True)
        response = self.save()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['notes'], 'Offline draft')
        self.assertNotIn('expected_notes', response.json())
        row.refresh_from_db()
        self.assertEqual(row.notes, 'Offline draft')
        self.assertTrue(row.bookmark)

    def test_competing_write_returns_conflict_and_preserves_all_progress(self):
        row = Progress.objects.create(user=self.learner, concept=self.lesson, version=2, notes='Earlier account note',
                                      parts=['concept'], bookmark=True, best_score=80)
        # The web account saves after the mobile client fetched its expected snapshot.
        web = self.api.patch(self.path, {'version': 2, 'notes': 'Newer note from web'}, format='json')
        self.assertEqual(web.status_code, 200)
        row.refresh_from_db()
        before = (row.notes, row.parts, row.bookmark, row.best_score, row.updated_at)
        # Saving a note alone is not a learning event and must not affect streaks.
        self.assertFalse(LearningDay.objects.filter(user=self.learner).exists())
        response = self.save(parts=['concept', 'practice'], bookmark=False)
        self.assertEqual(response.status_code, 409)
        row.refresh_from_db()
        self.assertEqual((row.notes, row.parts, row.bookmark, row.best_score, row.updated_at), before)
        self.assertFalse(LearningDay.objects.filter(user=self.learner).exists())

    def test_first_draft_can_compare_against_the_absent_notes_empty_value(self):
        self.assertFalse(Progress.objects.exists())
        response = self.save(expected_notes='')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Progress.objects.get().notes, 'Offline draft')

    def test_conflicting_snapshot_does_not_provision_a_blank_progress_record(self):
        response = self.save()
        self.assertEqual(response.status_code, 409)
        self.assertFalse(Progress.objects.exists())
        self.assertFalse(LearningDay.objects.exists())

    def test_stale_lesson_version_rejects_even_when_notes_match(self):
        row = Progress.objects.create(user=self.learner, concept=self.lesson, version=1, notes='Earlier account note',
                                      parts=['concept'], best_score=90)
        response = self.save(version=1)
        self.assertEqual(response.status_code, 409)
        row.refresh_from_db()
        self.assertEqual(row.notes, 'Earlier account note')
        self.assertEqual(row.version, 1)
        self.assertEqual(row.best_score, 90)

    def test_expected_snapshot_is_exact_and_account_scoped(self):
        Progress.objects.create(user=self.learner, concept=self.lesson, version=2, notes='  Existing note\n')
        Progress.objects.create(user=self.other, concept=self.lesson, version=2, notes='Other learner note')
        self.assertEqual(self.save(expected_notes='Existing note').status_code, 409)
        self.assertEqual(self.save(expected_notes='  Existing note\n').status_code, 200)
        self.assertEqual(Progress.objects.get(user=self.other).notes, 'Other learner note')

    def test_invalid_snapshot_cannot_change_notes_and_legacy_calls_remain_valid(self):
        for expected in [None, 'x' * 20001, ['invalid']]:
            self.assertEqual(self.save(expected_notes=expected).status_code, 400)
        missing_notes = self.api.patch(self.path, {'version': 2, 'expected_notes': ''}, format='json')
        self.assertEqual(missing_notes.status_code, 400)
        legacy = self.api.patch(self.path, {'version': 2, 'notes': 'Legacy note', 'bookmark': True}, format='json')
        self.assertEqual(legacy.status_code, 200)
        self.assertEqual(Progress.objects.get().notes, 'Legacy note')
        self.assertTrue(Progress.objects.get().bookmark)

    def test_public_release_advertises_atomic_notes_comparison_without_caching(self):
        self.api.force_authenticate(None)
        response = self.api.get('/api/learning/release/')
        self.assertEqual(response.status_code, 200)
        self.assertIs(response.json()['notes_compare_and_set'], True)
        self.assertIsInstance(response.json()['release'], str)
        self.assertIsInstance(response.json()['catalog_ready'], bool)
        self.assertIn('no-store', response['Cache-Control'])
