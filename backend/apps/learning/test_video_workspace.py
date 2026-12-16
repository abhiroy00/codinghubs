from importlib import import_module
from types import SimpleNamespace

from django.apps import apps as django_apps
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .models import Chapter, Concept, LearningCourse, Module, Progress, VideoBookmark, VideoLesson, VideoNote, VideoProgress


class VideoWorkspaceTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        users = get_user_model()
        cls.staff = users.objects.create_superuser('workspace-staff')
        cls.student = users.objects.create_user('workspace-student')
        cls.other = users.objects.create_user('workspace-other')
        category = CourseCategory.objects.create(slug='workspace-ai', name='Workspace AI')
        cls.product = Course.objects.create(category=category, slug='workspace-course', name='Workspace course')
        cls.course = LearningCourse.objects.create(
            slug='workspace-course', title='Workspace course', category='AI', summary='Course resources',
            commerce_course=cls.product, requires_enrollment=True,
        )
        cls.module = Module.objects.create(number=51, slug='workspace-module', title='Video module', course=cls.course)
        cls.first = VideoLesson.objects.create(
            course=cls.course, module=cls.module, position=1, title='First video',
            youtube_id='aaaaaaaaaaa', duration_seconds=600, is_published=True,
        )
        cls.second = VideoLesson.objects.create(
            course=cls.course, module=cls.module, position=2, title='Second video',
            youtube_id='bbbbbbbbbbb', duration_seconds=600, is_published=True,
        )
        Enrollment.objects.create(user=cls.student, course=cls.product, granted_by=cls.staff)
        Enrollment.objects.create(user=cls.other, course=cls.product, granted_by=cls.staff)

    def setUp(self):
        self.api = APIClient()
        self.api.force_authenticate(self.student)

    def test_notes_persist_and_are_scoped_to_the_authenticated_student(self):
        path = reverse('video-notes', args=[self.first.pk])
        saved = self.api.post(path, {'timestamp_seconds': 330, 'content': 'Explain the attention mask.'}, format='json')
        self.assertEqual(saved.status_code, 201)
        self.assertEqual(saved.data['module']['title'], self.module.title)
        self.assertEqual(self.api.get(path).data[0]['timestamp_seconds'], 330)

        note_id = saved.data['id']
        own = self.api.patch(reverse('video-note-detail', args=[note_id]), {'content': 'Updated explanation.'}, format='json')
        self.assertEqual(own.status_code, 200)
        self.assertEqual(own.data['content'], 'Updated explanation.')
        self.assertEqual(self.api.get('/api/learning/video-notes/?q=updated').data['count'], 1)

        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.patch(reverse('video-note-detail', args=[note_id]), {'content': 'Private edit.'}, format='json').status_code, 404)
        self.assertEqual(other.get('/api/learning/video-notes/').data['count'], 0)
        self.assertEqual(self.api.delete(reverse('video-note-detail', args=[note_id])).status_code, 204)
        self.assertTrue(VideoNote.objects.filter(pk=note_id, deleted_at__isnull=False).exists())
        self.assertEqual(self.api.get(path).data, [])

    def test_unified_notebook_creates_rich_personal_notes_and_isolates_users(self):
        created = self.api.post('/api/learning/notebook/', {
            'title': 'Python loops', 'content': '<p>Remember <strong>range</strong>.</p><script>alert(1)</script>',
            'content_format': 'html',
        }, format='json')
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data['kind'], 'note')
        self.assertNotIn('<script', created.data['content'])
        note_id = created.data['id']
        self.assertEqual(self.api.get('/api/learning/notebook/?tab=notes').data['count'], 1)

        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.get('/api/learning/notebook/').data['count'], 0)
        self.assertEqual(other.patch(f'/api/learning/notebook/items/note/{note_id}/', {'title': 'Private'}, format='json').status_code, 404)

        changed = self.api.patch(f'/api/learning/notebook/items/note/{note_id}/', {
            'title': 'Python loops revised', 'is_starred': True, 'revision_status': 'to_revise', 'document_version': 1,
        }, format='json')
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(changed.data['document_version'], 2)
        self.assertEqual(self.api.patch(f'/api/learning/notebook/items/note/{note_id}/', {
            'title': 'Stale edit', 'document_version': 1,
        }, format='json').status_code, 409)
        self.assertEqual(self.api.get('/api/learning/notebook/?tab=starred').data['count'], 1)

        self.assertEqual(self.api.delete(f'/api/learning/notebook/items/note/{note_id}/').status_code, 204)
        trash = self.api.get('/api/learning/notebook/?tab=trash')
        self.assertEqual(trash.data['count'], 1)
        self.assertEqual(self.api.post(f'/api/learning/notebook/items/note/{note_id}/', {'action': 'restore'}, format='json').status_code, 200)

    def test_written_lesson_note_is_unified_and_stays_synced_with_lesson_notes(self):
        chapter = Chapter.objects.create(module=self.module, title='Notebook', position=1)
        lesson = Concept.objects.create(chapter=chapter, title='Variables', slug='workspace-variables', position=1, version=1,
                                        published={'title': 'Variables', 'content': {}})
        created = self.api.post('/api/learning/notebook/', {
            'title': 'Variable notes', 'content': '', 'content_format': 'plain',
            'course': self.course.slug, 'module': self.module.pk, 'lesson': lesson.slug,
        }, format='json')
        self.assertEqual(created.status_code, 201)
        note_id = created.data['id']
        self.assertEqual(created.data['lesson']['slug'], lesson.slug)
        progress = self.api.patch(f'/api/learning/concepts/{lesson.slug}/progress/', {'version': 1, 'notes': 'Written from the lesson page.'}, format='json')
        self.assertEqual(progress.status_code, 200)
        self.assertEqual(VideoNote.objects.get(pk=note_id).content, 'Written from the lesson page.')
        self.assertEqual(self.api.get('/api/learning/notebook/?q=Written%20from').data['count'], 1)

    def test_legacy_progress_note_backfill_is_idempotent_and_retains_original(self):
        chapter = Chapter.objects.create(module=self.module, title='Legacy notes', position=1)
        lesson = Concept.objects.create(chapter=chapter, title='Legacy lesson', slug='workspace-legacy-note', position=1,
                                        version=1, published={'title': 'Legacy lesson'})
        progress = Progress.objects.create(user=self.student, concept=lesson, notes='Existing lesson notes')
        migration = import_module('apps.learning.migrations.0019_unified_notebook')
        schema_editor = SimpleNamespace(connection=SimpleNamespace(alias='default'))

        migration.copy_legacy_notes(django_apps, schema_editor)
        migration.copy_legacy_notes(django_apps, schema_editor)

        copied = VideoNote.objects.get(legacy_progress=progress)
        self.assertEqual(copied.content, 'Existing lesson notes')
        self.assertEqual(copied.concept_id, lesson.pk)
        self.assertEqual(progress.refresh_from_db() or progress.notes, 'Existing lesson notes')

    def test_video_and_written_bookmarks_share_star_revision_and_recoverable_trash(self):
        chapter = Chapter.objects.create(module=self.module, title='Bookmarks', position=1)
        lesson = Concept.objects.create(chapter=chapter, title='Loops', slug='workspace-loop-bookmark', position=1,
                                        version=1, published={'title': 'Loops'})
        progress = Progress.objects.create(user=self.student, concept=lesson, bookmark=True)
        video_bookmark = VideoBookmark.objects.create(user=self.student, video=self.first, timestamp_seconds=44, title='Loop demo')
        list_response = self.api.get('/api/learning/notebook/?tab=bookmarks')
        self.assertEqual(list_response.data['count'], 2)
        video_item = next(row for row in list_response.data['results'] if row['kind'] == 'video_bookmark')
        lesson_item = next(row for row in list_response.data['results'] if row['kind'] == 'lesson_bookmark')
        self.assertEqual(video_item['content'], '')
        self.assertEqual(video_item['content_format'], 'plain')

        changed_video = self.api.patch(f"/api/learning/notebook/items/video_bookmark/{video_bookmark.pk}/", {
            'is_starred': True, 'revision_status': 'to_revise', 'document_version': video_item['document_version'],
        }, format='json')
        self.assertEqual(changed_video.status_code, 200)
        changed_lesson = self.api.patch(f"/api/learning/notebook/items/lesson_bookmark/{progress.pk}/", {
            'title': 'Loop lesson', 'is_starred': True, 'revision_status': 'revised', 'document_version': lesson_item['document_version'],
        }, format='json')
        self.assertEqual(changed_lesson.status_code, 200)
        self.assertEqual(self.api.get('/api/learning/notebook/?tab=starred').data['count'], 2)

        self.assertEqual(self.api.delete(f'/api/learning/notebook/items/video_bookmark/{video_bookmark.pk}/').status_code, 204)
        self.assertEqual(self.api.delete(f'/api/learning/notebook/items/lesson_bookmark/{progress.pk}/').status_code, 204)
        self.assertEqual(self.api.get('/api/learning/notebook/?tab=trash').data['count'], 2)
        self.assertEqual(self.api.post(f'/api/learning/notebook/items/lesson_bookmark/{progress.pk}/', {'action': 'restore'}, format='json').status_code, 200)

    def test_timestamp_validation_and_locked_video_permissions(self):
        locked = reverse('video-notes', args=[self.second.pk])
        self.assertEqual(self.api.get(locked).status_code, 404)
        self.assertEqual(self.api.post(locked, {'timestamp_seconds': 5, 'content': 'A valid private note.'}, format='json').status_code, 404)

        invalid = self.api.post(reverse('video-notes', args=[self.first.pk]), {
            'timestamp_seconds': 601, 'content': 'This timestamp is outside the video.',
        }, format='json')
        self.assertEqual(invalid.status_code, 400)
        self.assertFalse(VideoNote.objects.exists())

        VideoProgress.objects.create(user=self.student, video=self.first, watched_seconds=600, last_position=600, completed_at=timezone.now())
        self.assertEqual(self.api.post(locked, {'timestamp_seconds': 5, 'content': 'A note on the unlocked video.'}, format='json').status_code, 201)

    def test_bookmarks_are_chronological_editable_and_duplicate_safe(self):
        path = reverse('video-bookmarks', args=[self.first.pk])
        body = {'timestamp_seconds': 525, 'title': 'Vector projection', 'description': 'Compare the two arrows.'}
        saved = self.api.post(path, body, format='json')
        self.assertEqual(saved.status_code, 201)
        duplicate = self.api.post(path, {**body, 'title': 'Duplicate click'}, format='json')
        self.assertEqual(duplicate.status_code, 200)
        self.assertEqual(duplicate.data['id'], saved.data['id'])
        self.assertEqual(VideoBookmark.objects.count(), 1)

        detail = reverse('video-bookmark-detail', args=[saved.data['id']])
        changed = self.api.patch(detail, {'title': 'Revisit this step'}, format='json')
        self.assertEqual(changed.data['title'], 'Revisit this step')
        self.assertEqual(self.api.get(path).data[0]['timestamp_seconds'], 525)
        self.assertEqual(self.api.delete(detail).status_code, 204)

    def test_notebook_filters_and_enrollment_revocation_remove_private_rows(self):
        first_note = VideoNote.objects.create(user=self.student, video=self.first, timestamp_seconds=12, content='Vector')
        VideoProgress.objects.create(user=self.student, video=self.first, watched_seconds=600, last_position=600, completed_at=timezone.now())
        second_note = VideoNote.objects.create(user=self.student, video=self.second, timestamp_seconds=28, content='Matrix')
        response = self.api.get('/api/learning/video-notes/?course=workspace-course&module=' + str(self.module.pk) + '&lesson=' + str(self.second.pk))
        self.assertEqual([row['id'] for row in response.data['results']], [second_note.pk])
        self.assertNotEqual(first_note.pk, second_note.pk)

        Enrollment.objects.filter(user=self.student, course=self.product).update(revoked_at=timezone.now())
        self.assertEqual(self.api.get('/api/learning/video-notes/').data['count'], 0)
        self.assertEqual(self.api.patch(reverse('video-note-detail', args=[second_note.pk]), {'content': 'No longer accessible.'}, format='json').status_code, 404)

    def test_resources_use_published_course_material_only(self):
        chapter = Chapter.objects.create(module=self.module, title='References', position=1)
        content = {part: {'blocks': []} for part in ('concept', 'practice', 'industry', 'assessment')}
        content['concept']['blocks'].append({'type': 'code', 'title': 'Example', 'body': 'print(\"safe\")'})
        content['assessment']['assignment'] = {'problem': 'Build a parser.'}
        content['assessment']['quiz'] = [{'question': 'What is the first step?', 'options': ['Read', 'Guess'], 'answer': 0}]
        published = {
            'title': 'Reference lesson', 'references': [
                {'title': 'Slides', 'url': 'https://cdn.example.test/lesson.pptx'},
                {'title': 'Repository', 'url': 'https://github.com/example/course'},
                {'title': 'Handout', 'url': 'https://cdn.example.test/handout.pdf'},
            ], 'content': content,
        }
        Concept.objects.create(chapter=chapter, title='Reference lesson', slug='workspace-reference', position=1, version=1, published=published)
        Concept.objects.create(chapter=chapter, title='Draft lesson', slug='workspace-draft', position=2, version=0, published=published)

        response = self.api.get(reverse('video-course-resources', args=[self.course.slug]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual({item['kind'] for item in response.data}, {'Source code', 'Assignment', 'Practice question', 'Presentation', 'GitHub', 'PDF'})
        question = next(item for item in response.data if item['kind'] == 'Practice question')
        self.assertNotIn('answer', question)
        self.assertTrue(all(item['lesson']['slug'] == 'workspace-reference' for item in response.data if item['lesson']))
