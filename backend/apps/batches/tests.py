from datetime import timedelta
from uuid import uuid4

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.roles import EDUCATORS_GROUP
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from apps.learning.models import AssignmentSubmission, Chapter, Concept, LearningCourse, Module
from .models import AttendanceRecord, Batch, BatchMembership, Classroom, Session


class BatchTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        user_model = get_user_model()
        cls.staff = user_model.objects.create_superuser('operations')
        cls.trainer = user_model.objects.create_user('online-trainer')
        cls.other_trainer = user_model.objects.create_user('offline-trainer')
        cls.student = user_model.objects.create_user('online-learner')
        cls.other_student = user_model.objects.create_user('offline-learner')
        group = Group.objects.create(name=EDUCATORS_GROUP)
        group.user_set.add(cls.trainer, cls.other_trainer)
        category = CourseCategory.objects.create(name='Python', slug='python')
        cls.course = Course.objects.create(category=category, name='Python course', slug='python')
        cls.room = Classroom.objects.create(name='Room A', address='Campus A')
        cls.online = Batch.objects.create(name='Online morning', course=cls.course, mode='online', trainer=cls.trainer)
        cls.offline = Batch.objects.create(
            name='Offline morning', course=cls.course, mode='offline', trainer=cls.other_trainer, classroom=cls.room,
        )
        start = timezone.now() - timedelta(minutes=30)
        cls.student_enrollment = Enrollment.objects.create(user=cls.student, course=cls.course, granted_by=cls.staff)
        other_enrollment = Enrollment.objects.create(user=cls.other_student, course=cls.course, granted_by=cls.staff)
        cls.member = BatchMembership.objects.create(batch=cls.online, enrollment=cls.student_enrollment, starts_at=start)
        cls.other_member = BatchMembership.objects.create(batch=cls.offline, enrollment=other_enrollment, starts_at=start)
        cls.session = Session.objects.create(
            batch=cls.online, title='Online lesson', starts_at=start, ends_at=start + timedelta(hours=1),
            join_url='https://meeting.example.com/join/private',
        )
        cls.other_session = Session.objects.create(
            batch=cls.offline, title='Offline lesson', starts_at=start, ends_at=start + timedelta(hours=1),
        )

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.api = APIClient()

    def test_batch_and_timetable_scoped_to_membership_and_trainer(self):
        batches = reverse('batch-list')
        timetable = reverse('batch-timetable', args=[self.online.pk])
        self.assertEqual(self.api.get(batches).status_code, 401)
        self.api.force_authenticate(self.other_student)
        result = self.api.get(batches).json()['results']
        self.assertEqual([batch['id'] for batch in result], [self.offline.pk])
        self.assertEqual(result[0]['classroom'], {'name': 'Room A', 'address': 'Campus A'})
        self.assertEqual(self.api.get(timetable).status_code, 404)
        self.api.force_authenticate(self.student)
        response = self.api.get(timetable)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json()['results'][0]['join_url'], self.session.join_url)
        self.assertEqual(self.api.get(timetable + '?upcoming=1').json()['count'], 1)
        self.session.cancelled = True
        self.session.save(update_fields=['cancelled'])
        self.assertIsNone(self.api.get(timetable).json()['results'][0]['join_url'])
        self.assertEqual(self.api.get(timetable + '?upcoming=1').json()['count'], 0)
        self.api.force_authenticate(self.trainer)
        self.assertEqual([row['id'] for row in self.api.get(batches).json()['results']], [self.online.pk])
        self.api.force_authenticate(self.staff)
        self.assertEqual(self.api.get(batches).json()['count'], 2)

    def test_attendance_write_is_scoped_and_repeat_is_idempotent(self):
        route = reverse('batch-attendance', args=[self.session.pk, self.member.pk])
        roster = reverse('batch-session-roster', args=[self.session.pk])
        self.api.force_authenticate(self.student)
        self.assertEqual(self.api.put(route, {'status': 'present'}, format='json').status_code, 404)
        self.assertEqual(self.api.get(roster).status_code, 404)
        self.api.force_authenticate(self.other_trainer)
        self.assertEqual(self.api.put(route, {'status': 'present'}, format='json').status_code, 404)
        self.api.force_authenticate(self.trainer)
        self.assertEqual(self.api.get(roster).json()['results'][0]['membership_id'], self.member.pk)
        self.assertEqual(self.api.put(route, {'status': 'present'}, format='json').status_code, 201)
        self.assertEqual(self.api.put(route, {'status': 'present'}, format='json').status_code, 200)
        self.assertEqual(self.api.put(route, {'status': 'late'}, format='json').status_code, 200)
        self.assertEqual(AttendanceRecord.objects.count(), 1)
        self.assertEqual(LogEntry.objects.filter(user=self.trainer).count(), 2)
        cross_batch = reverse('batch-attendance', args=[self.session.pk, self.other_member.pk])
        self.assertEqual(self.api.put(cross_batch, {'status': 'present'}, format='json').status_code, 404)
        future = Session.objects.create(
            batch=self.online, title='Future class', starts_at=timezone.now() + timedelta(days=1),
            ends_at=timezone.now() + timedelta(days=1, hours=1),
        )
        route_future = reverse('batch-attendance', args=[future.pk, self.member.pk])
        self.assertEqual(self.api.put(route_future, {'status': 'present'}, format='json').status_code, 400)
        self.api.force_authenticate(self.student)
        timetable = self.api.get(reverse('batch-timetable', args=[self.online.pk])).json()['results']
        self.assertEqual(timetable[0]['attendance']['status'], 'late')

    def test_transfer_hides_later_sessions_and_preserves_attendance(self):
        AttendanceRecord.objects.create(session=self.session, membership=self.member, status='present', marked_by=self.trainer)
        boundary = self.session.ends_at
        self.member.ends_at = boundary
        self.member.save()
        BatchMembership.objects.create(batch=self.offline, enrollment=self.student_enrollment, starts_at=boundary)
        Session.objects.create(
            batch=self.online, title='After transfer', starts_at=boundary,
            ends_at=boundary + timedelta(minutes=45), join_url='https://meeting.example.com/join/other',
        )
        self.api.force_authenticate(self.student)
        timetable = self.api.get(reverse('batch-timetable', args=[self.online.pk])).json()['results']
        self.assertEqual([row['id'] for row in timetable], [self.session.pk])
        self.assertEqual(timetable[0]['attendance']['status'], 'present')
        self.assertEqual(self.api.get(reverse('batch-timetable', args=[self.offline.pk])).json()['count'], 0)
        self.student_enrollment.revoked_at = timezone.now()
        self.student_enrollment.save()
        self.assertEqual(self.api.get(reverse('batch-list')).json()['count'], 0)

    def test_django_admin_schedules_and_rejects_a_trainer_collision(self):
        self.client.force_login(self.staff)
        batch_add = reverse('admin:batches_batch_add')
        response = self.client.post(batch_add, {
            'name': 'Second online', 'course': self.course.pk, 'mode': 'online',
            'trainer': self.trainer.pk, 'is_active': 'on',
        })
        self.assertEqual(response.status_code, 302)
        batch = Batch.objects.get(name='Second online')
        session_add = reverse('admin:batches_session_add')
        starts = timezone.localtime(self.session.starts_at)
        ends = timezone.localtime(self.session.ends_at)
        form_data = {
            'batch': batch.pk, 'title': 'Another class',
            'starts_at_0': starts.date().isoformat(), 'starts_at_1': starts.strftime('%H:%M:%S'),
            'ends_at_0': ends.date().isoformat(), 'ends_at_1': ends.strftime('%H:%M:%S'),
        }
        response = self.client.post(session_add, form_data)
        self.assertContains(response, 'booked for this time')
        self.assertFalse(batch.sessions.exists())
        form_data['starts_at_0'] = (starts.date() + timedelta(days=1)).isoformat()
        form_data['ends_at_0'] = (ends.date() + timedelta(days=1)).isoformat()
        self.assertEqual(self.client.post(session_add, form_data).status_code, 302)
        self.assertEqual(batch.sessions.count(), 1)

    def test_django_admin_allocates_and_marks_attendance_for_an_offline_batch(self):
        self.client.force_login(self.staff)
        candidate = get_user_model().objects.create_user('new-offline-student')
        enrollment = Enrollment.objects.create(user=candidate, course=self.course, granted_by=self.staff)
        start = timezone.localtime(self.other_session.starts_at) - timedelta(minutes=1)
        response = self.client.post(reverse('admin:batches_batchmembership_add'), {
            'batch': self.offline.pk, 'enrollment': enrollment.pk,
            'starts_at_0': start.date().isoformat(), 'starts_at_1': start.strftime('%H:%M:%S'),
        })
        self.assertEqual(response.status_code, 302)
        membership = BatchMembership.objects.get(enrollment=enrollment)
        response = self.client.post(reverse('admin:batches_attendancerecord_add'), {
            'session': self.other_session.pk, 'membership': membership.pk, 'status': 'present',
        })
        self.assertEqual(response.status_code, 302)
        record = AttendanceRecord.objects.get(membership=membership)
        self.assertEqual(record.marked_by, self.staff)
        self.assertEqual(record.status, 'present')

    def test_workspace_login_directory_and_reports_enforce_roles(self):
        password = 'Workspace-check-415!'
        for account in (self.student, self.trainer):
            account.set_password(password)
            account.save(update_fields=['password'])
        login = reverse('educator-login')
        self.assertEqual(self.api.post(login, {'username': self.student.username, 'password': password}, format='json').status_code, 401)
        result = self.api.post(login, {'username': self.trainer.username, 'password': password}, format='json')
        self.assertEqual(result.status_code, 200)
        self.api.credentials(HTTP_AUTHORIZATION=f"Bearer {result.data['access']}")
        identity = self.api.get(reverse('lms-workspace')).json()
        self.assertTrue(identity['educator'])
        self.assertFalse(identity['staff'])
        self.assertEqual(self.api.get(reverse('educator-directory')).status_code, 403)
        self.assertEqual(self.api.get(reverse('batch-overview')).json()['online'], 1)
        self.assertEqual(self.api.get(reverse('batch-overview')).json()['offline'], 0)
        roster = reverse('batch-session-roster', args=[self.session.pk])
        report = self.api.get(roster).json()
        self.assertTrue(report['can_mark'])
        self.assertEqual(report['attendance_totals']['unmarked'], 1)
        AttendanceRecord.objects.create(session=self.session, membership=self.member, status='present', marked_by=self.trainer)
        report = self.api.get(roster).json()
        self.assertEqual(report['attendance_totals']['unmarked'], 0)
        self.assertEqual(report['attendance_totals']['present'], 1)
        self.api.force_authenticate(self.staff)
        self.assertEqual(self.api.get(reverse('educator-directory')).json()['count'], 2)
        self.assertEqual(self.api.get(reverse('batch-overview')).json()['offline'], 1)

    def test_educator_can_grade_only_submissions_in_their_batch_at_submission_time(self):
        learning = LearningCourse.objects.create(
            commerce_course=self.course, slug='python-labs', title='Python labs', category='Python', summary='Labs',
        )
        module = Module.objects.create(course=learning, number=100, slug='python-module', title='Module')
        chapter = Chapter.objects.create(module=module, position=1, title='Chapter')
        concept = Concept.objects.create(chapter=chapter, position=1, slug='python-work', title='Work', version=1)

        def submit(user, version, submitted_at):
            return AssignmentSubmission.objects.create(
                request_key=uuid4(), user=user, concept=concept, concept_version=version,
                assignment_snapshot={'title': 'Python work', 'assignment': {'rubric': 'Review implementation.'}},
                response='An example implementation.', submitted_at=submitted_at,
            )

        allowed = submit(self.student, 1, self.member.starts_at)
        outside_dates = submit(self.student, 2, self.member.starts_at - timedelta(seconds=1))
        other_batch = submit(self.other_student, 1, self.other_member.starts_at)
        grade = {'score': 85, 'acceptance_confirmed': True, 'feedback': 'All required acceptance checks passed.', 'review_version': 0}
        self.api.force_authenticate(self.trainer)
        self.assertEqual([row['id'] for row in self.api.get(reverse('educator-submissions')).json()['results']], [str(allowed.pk)])
        for denied in (outside_dates, other_batch):
            path = reverse('educator-review', args=[denied.pk])
            self.assertEqual(self.api.get(path).status_code, 404)
            self.assertEqual(self.api.post(path, grade, format='json').status_code, 404)
        path = reverse('educator-review', args=[allowed.pk])
        self.assertTrue(self.api.get(path).json()['can_grade'])
        self.assertEqual(self.api.post(path, grade, format='json').status_code, 200)
        self.assertEqual(self.api.post(path, grade, format='json').status_code, 409)
        self.trainer.groups.clear()
        self.assertEqual(self.api.get(path).status_code, 403)
