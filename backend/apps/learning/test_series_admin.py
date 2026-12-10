from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog
from .models import LearningCourse, Module, VideoLesson, VideoProgress

BASE = '/api/admin/learning/'


class SeriesAdminTests(TestCase):
    def setUp(self):
        users = get_user_model()
        self.root = users.objects.create_superuser('root')
        self.learner = users.objects.create_user('learner')
        self.admin = APIClient()
        self.admin.force_authenticate(self.root)

    def create_series(self, title='AI Engineer Bootcamp'):
        response = self.admin.post(BASE + 'series/', {'title': title, 'category': 'Artificial intelligence',
                                                       'summary': 'Weekly recorded sessions.'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def add_video(self, course_id, **overrides):
        body = {'title': 'Intro', 'youtube': 'https://youtu.be/aircAruvnKk', 'duration': '19:13', 'is_published': True, **overrides}
        return self.admin.post(f'{BASE}series/{course_id}/', body, format='json')

    def test_staff_build_publish_and_learners_see_published_videos(self):
        course = self.create_series()
        self.assertEqual((course['slug'], course['is_active'], course['requires_enrollment']), ('ai-engineer-bootcamp', False, False))
        duplicate = self.admin.post(BASE + 'series/', {'title': 'AI Engineer Bootcamp', 'category': 'Artificial intelligence',
                                                        'summary': 'Duplicate title.'}, format='json')
        self.assertEqual(duplicate.status_code, 400)
        self.assertIn('already exists', duplicate.data['title'][0])

        first = self.add_video(course['id'])
        self.assertEqual((first.status_code, first.data['youtube_id'], first.data['duration_seconds'], first.data['position']),
                         (201, 'aircAruvnKk', 1153, 1))
        draft = self.add_video(course['id'], title='Gradient descent', youtube='IHZwWFHWa-w', duration='21:00', is_published=False).data
        self.assertEqual(draft['position'], 2)

        detail = self.admin.get(f"{BASE}series/{course['id']}/").data
        self.assertEqual((detail['videos_total'], detail['videos_published'], detail['publish_blockers'], detail['can_publish']), (2, 1, [], True))
        self.assertEqual((detail['cover_youtube_id'], detail['runtime_seconds']), ('aircAruvnKk', 1153))
        listed = {row['id']: row for row in self.admin.get(BASE + 'series/').data}
        self.assertEqual((listed[course['id']]['videos_total'], listed[course['id']]['runtime_seconds']), (2, 1153))

        learner = APIClient()
        learner.force_authenticate(self.learner)
        series_url = f"/api/learning/courses/{course['slug']}/videos/"

        # Adding the first published video already took this free course live.
        self.assertTrue(first.data['course_went_live'])
        self.assertTrue(LearningCourse.objects.get(pk=course['id']).is_active)
        self.assertEqual([v['title'] for v in learner.get(series_url).json()['videos']], ['Intro'])
        catalog = {c['slug']: c for c in learner.get('/api/learning/courses/').json()}
        self.assertEqual(catalog[course['slug']]['video_count'], 1)

        self.admin.patch(f"{BASE}videos/{draft['id']}/", {'is_published': True}, format='json')
        self.admin.post(f"{BASE}series/{course['id']}/order/", {'ids': [draft['id'], first.data['id']]}, format='json')
        self.assertEqual([v['title'] for v in learner.get(series_url).json()['videos']], ['Gradient descent', 'Intro'])

        self.admin.post(f"{BASE}series/{course['id']}/publish/", {'live': False}, format='json')
        self.assertEqual(learner.get(series_url).status_code, 404)
        actions = list(AuditLog.objects.order_by('pk').values_list('action', flat=True))
        self.assertEqual(actions, ['learning.series_created', 'learning.video_added', 'learning.series_published',
                                   'learning.video_added', 'learning.video_changed', 'learning.series_reordered',
                                   'learning.series_unpublished'])

    def test_drafts_and_paid_courses_do_not_go_live_on_their_own(self):
        course = self.create_series()
        draft = self.add_video(course['id'], is_published=False).data
        self.assertFalse(draft['course_went_live'])
        self.assertFalse(LearningCourse.objects.get(pk=course['id']).is_active)
        self.assertTrue(self.admin.patch(f"{BASE}videos/{draft['id']}/", {'is_published': True}, format='json').data['course_went_live'])

        paid = self.create_series('Paid series')
        LearningCourse.objects.filter(pk=paid['id']).update(requires_enrollment=True)
        self.assertFalse(self.add_video(paid['id']).data['course_went_live'])
        self.assertFalse(LearningCourse.objects.get(pk=paid['id']).is_active)

    def test_publishing_needs_a_published_video_and_a_mapping_for_paid_courses(self):
        course = self.create_series()
        refused = self.admin.post(f"{BASE}series/{course['id']}/publish/", {'live': True}, format='json')
        self.assertEqual((refused.status_code, refused.data['publish_blockers']), (400, ['Publish at least one video.']))
        self.add_video(course['id'], is_published=False)
        refused = self.admin.post(f"{BASE}series/{course['id']}/publish/", {'live': True}, format='json')
        self.assertEqual(refused.status_code, 400)
        VideoLesson.objects.update(is_published=True)
        LearningCourse.objects.filter(pk=course['id']).update(requires_enrollment=True)
        refused = self.admin.post(f"{BASE}series/{course['id']}/publish/", {'live': True}, format='json')
        self.assertIn('A paid course needs its commerce course mapped in Django admin.', refused.data['publish_blockers'])
        self.assertFalse(LearningCourse.objects.get(pk=course['id']).is_active)
        self.assertEqual(self.admin.post(f"{BASE}series/{course['id']}/publish/", {'live': 'yes'}, format='json').status_code, 400)

    def test_video_validation(self):
        course = self.create_series()
        for overrides in ({'youtube': 'https://vimeo.com/123'}, {'duration': '1:2:3:4'}, {'duration': '0'}, {'title': ''}):
            response = self.add_video(course['id'], **overrides)
            self.assertEqual(response.status_code, 400, overrides)
        self.assertFalse(VideoLesson.objects.exists())

    def test_video_module_assignment_is_course_scoped_and_available_to_learners(self):
        course = self.create_series('Mapped series')
        learning = LearningCourse.objects.get(pk=course['id'])
        module = Module.objects.create(number=52, slug='mapped-video-module', title='Foundations', course=learning)
        other = self.create_series('Other series')
        other_module = Module.objects.create(number=53, slug='other-video-module', title='Other', course_id=other['id'])

        video = self.add_video(course['id'], module_id=module.pk).data
        self.assertEqual(video['module_title'], 'Foundations')
        detail = self.admin.get(f"{BASE}series/{course['id']}/").data
        self.assertEqual(detail['modules'], [{'id': module.pk, 'number': module.number, 'title': module.title}])
        self.assertEqual(self.admin.get(f"/api/learning/courses/{learning.slug}/videos/").status_code, 200)
        self.assertEqual(self.admin.patch(f"{BASE}videos/{video['id']}/", {'module_id': None}, format='json').data['module_id'], None)

        invalid = self.add_video(course['id'], title='Wrong module', module_id=other_module.pk)
        self.assertEqual(invalid.status_code, 404)

    def test_reorder_must_list_every_video_once(self):
        course = self.create_series()
        ids = [self.add_video(course['id'], title=f'Episode {n}').data['id'] for n in (1, 2, 3)]
        url = f"{BASE}series/{course['id']}/order/"
        for bad in ([ids[0], ids[1]], [ids[0], ids[0], ids[1]], [*ids, 99999]):
            self.assertEqual(self.admin.post(url, {'ids': bad}, format='json').status_code, 400)
        ordered = self.admin.post(url, {'ids': list(reversed(ids))}, format='json').data
        self.assertEqual([(v['title'], v['position']) for v in ordered], [('Episode 3', 1), ('Episode 2', 2), ('Episode 1', 3)])

    def test_watched_videos_cannot_be_deleted(self):
        course = self.create_series()
        watched = self.add_video(course['id']).data
        unwatched = self.add_video(course['id'], title='Spare').data
        VideoProgress.objects.create(user=self.learner, video_id=watched['id'], watched_seconds=30)
        self.assertEqual(self.admin.delete(f"{BASE}videos/{watched['id']}/").status_code, 400)
        self.assertEqual(self.admin.get(f"{BASE}series/{course['id']}/").data['videos'][0]['learners'], 1)
        self.assertEqual(self.admin.delete(f"{BASE}videos/{unwatched['id']}/").status_code, 204)
        self.assertEqual(list(VideoLesson.objects.values_list('pk', flat=True)), [watched['id']])

    def test_access_requires_staff_model_permissions(self):
        course = self.create_series()
        self.assertEqual(APIClient().get(BASE + 'series/').status_code, 401)
        student = APIClient()
        student.force_authenticate(self.learner)
        self.assertEqual(student.get(BASE + 'series/').status_code, 403)

        editor = get_user_model().objects.create_user('editor', is_staff=True)
        client = APIClient()
        client.force_authenticate(editor)
        self.assertEqual(client.get(BASE + 'series/').status_code, 403)
        editor.user_permissions.add(*Permission.objects.filter(codename__in=['view_learningcourse', 'view_videolesson', 'add_videolesson']))
        editor = get_user_model().objects.get(pk=editor.pk)
        client.force_authenticate(editor)
        self.assertEqual(client.get(BASE + 'series/').status_code, 200)
        self.assertEqual(client.post(f"{BASE}series/{course['id']}/", {'title': 'Intro', 'youtube': 'aircAruvnKk', 'duration': '60'},
                                     format='json').status_code, 201)
        self.assertFalse(client.get(f"{BASE}series/{course['id']}/").data['can_publish'])
        self.assertEqual(client.post(f"{BASE}series/{course['id']}/publish/", {'live': True}, format='json').status_code, 403)
        self.assertEqual(client.post(BASE + 'series/', {'title': 'X', 'category': 'Y', 'summary': 'Z'}, format='json').status_code, 403)
