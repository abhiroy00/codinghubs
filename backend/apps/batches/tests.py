from datetime import timedelta
from unittest.mock import patch
from uuid import uuid4

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.roles import EDUCATORS_GROUP
from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from apps.learning.models import AssignmentSubmission, Chapter, Concept, LearningCourse, Module
from .models import (
    AttendanceRecord, Batch, BatchMembership, Classroom, ClassDelivery, ClassNotification,
    ClassNotificationPreference, ExpoDevice, Session,
)
from .notifications import check_push_receipts, dispatch, notify_class, queue_reminders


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
        future_start = timezone.localtime(timezone.now() + timedelta(days=1)).replace(second=0, microsecond=0)
        scheduled = Session.objects.create(
            batch=self.offline, title='Upcoming offline class', starts_at=future_start,
            ends_at=future_start + timedelta(hours=1),
        )
        start = timezone.localtime(self.other_session.starts_at) - timedelta(minutes=1)
        response = self.client.post(reverse('admin:batches_batchmembership_add'), {
            'batch': self.offline.pk, 'enrollment': enrollment.pk,
            'starts_at_0': start.date().isoformat(), 'starts_at_1': start.strftime('%H:%M:%S'),
        })
        self.assertEqual(response.status_code, 302)
        membership = BatchMembership.objects.get(enrollment=enrollment)
        self.assertTrue(ClassNotification.objects.filter(user=candidate, session=scheduled, kind='scheduled').exists())
        self.api.force_authenticate(candidate)
        classes = self.api.get(reverse('student-live-classes') + '?scope=upcoming&next=1').json()
        self.assertIn(scheduled.pk, [row['id'] for row in classes['results']])
        class_date = timezone.localtime(scheduled.starts_at).date().isoformat()
        calendar = self.api.get(
            reverse('student-live-classes') + f'?scope=upcoming&from={class_date}&to={class_date}',
        ).json()
        self.assertEqual([row['id'] for row in calendar['results']], [scheduled.pk])
        self.assertEqual(self.api.get(reverse('class-notifications')).json()['unread_count'], 1)
        response = self.client.post(reverse('admin:batches_attendancerecord_add'), {
            'session': self.other_session.pk, 'membership': membership.pk, 'status': 'present',
        })
        self.assertEqual(response.status_code, 302)
        record = AttendanceRecord.objects.get(membership=membership)
        self.assertEqual(record.marked_by, self.staff)
        self.assertEqual(record.status, 'present')

    def test_workspace_management_schedules_notifies_and_scopes_student_join(self):
        candidate = get_user_model().objects.create_user('workspace-student')
        enrollment = Enrollment.objects.create(user=candidate, course=self.course, granted_by=self.staff)
        self.api.force_authenticate(self.staff)
        manage_batches = reverse('batch-management')
        created_batch = self.api.post(manage_batches, {
            'name': 'Workspace evening', 'course': self.course.pk, 'mode': 'online',
            'trainer': self.trainer.pk, 'is_active': True,
        }, format='json')
        self.assertEqual(created_batch.status_code, 201, created_batch.data)
        batch_id = created_batch.data['id']
        updated_batch = self.api.patch(reverse('batch-management-detail', args=[batch_id]), {'name': 'Workspace evening edited'}, format='json')
        self.assertEqual(updated_batch.status_code, 200, updated_batch.data)
        self.assertEqual(updated_batch.data['name'], 'Workspace evening edited')

        room = self.api.post(reverse('classroom-management'), {
            'name': 'Workspace classroom', 'address': 'Development campus', 'is_active': True,
        }, format='json')
        self.assertEqual(room.status_code, 201, room.data)
        room_id = room.data['id']
        self.assertEqual(self.api.get(reverse('classroom-management-detail', args=[room_id])).status_code, 200)
        self.assertEqual(self.api.patch(reverse('classroom-management-detail', args=[room_id]), {
            'address': 'Development campus, room 2',
        }, format='json').status_code, 200)

        start = timezone.now() + timedelta(days=1)
        create_session = self.api.post(reverse('session-management'), {
            'batch': batch_id, 'title': 'Workspace live lesson', 'starts_at': start.isoformat(),
            'ends_at': (start + timedelta(hours=1)).isoformat(),
            'join_url': 'https://meet.google.com/workspace-room', 'cancelled': False,
        }, format='json')
        self.assertEqual(create_session.status_code, 201, create_session.data)
        session_id = create_session.data['id']

        allocated = self.api.post(reverse('allocation-management'), {
            'batch': batch_id, 'enrollment': enrollment.pk, 'starts_at': timezone.now().isoformat(),
        }, format='json')
        self.assertEqual(allocated.status_code, 201, allocated.data)
        changed_allocation = self.api.patch(reverse('allocation-management-detail', args=[allocated.data['id']]), {
            'ends_at': (start + timedelta(hours=2)).isoformat(),
        }, format='json')
        self.assertEqual(changed_allocation.status_code, 200, changed_allocation.data)
        self.assertEqual(self.api.get(reverse('session-management-detail', args=[session_id])).status_code, 200)
        self.assertTrue(ClassNotification.objects.filter(user=candidate, session_id=session_id, kind='scheduled').exists())

        self.api.force_authenticate(candidate)
        classes = self.api.get(reverse('student-live-classes') + '?scope=upcoming&next=1').json()
        self.assertIn(session_id, [row['id'] for row in classes['results']])
        class_day = timezone.localtime(start).date().isoformat()
        dated = self.api.get(reverse('student-live-classes') + f'?from={class_day}&to={class_day}').json()
        self.assertIn(session_id, [row['id'] for row in dated['results']])
        self.assertEqual(self.api.get(reverse('class-notifications')).json()['unread_count'], 1)
        join_path = reverse('batch-session-join', args=[session_id])
        self.assertEqual(self.api.get(join_path).json()['join_state'], 'upcoming')
        self.assertIsNone(self.api.get(join_path).json()['join_url'])
        with patch('apps.batches.views.timezone.now', return_value=start - timedelta(minutes=10)):
            self.assertEqual(self.api.get(join_path).json()['join_url'], 'https://meet.google.com/workspace-room')

        self.api.force_authenticate(self.other_student)
        self.assertEqual(self.api.get(join_path).status_code, 404)
        self.assertNotIn(session_id, [row['id'] for row in self.api.get(reverse('student-live-classes')).json()['results']])

        self.api.force_authenticate(self.trainer)
        self.assertEqual(self.api.post(reverse('session-management'), {
            'batch': batch_id, 'title': 'Unauthorized', 'starts_at': start.isoformat(),
            'ends_at': (start + timedelta(hours=1)).isoformat(),
        }, format='json').status_code, 403)

    def test_batch_manager_can_choose_only_active_educators_without_user_directory_permission(self):
        operator = get_user_model().objects.create_user('batch-operator', is_staff=True)
        permissions = Permission.objects.filter(
            content_type__app_label__in=('batches', 'courses'),
            codename__in=('add_batch', 'view_batch', 'view_course'),
        )
        operator.user_permissions.add(*permissions)
        self.api.force_authenticate(operator)

        response = self.api.get(reverse('batch-management-options'))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {row['id'] for row in response.json()['educators']},
            {self.trainer.pk, self.other_trainer.pk},
        )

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

    def test_join_url_requires_current_membership_and_opens_within_window(self):
        path = reverse('batch-session-join', args=[self.session.pk])
        self.assertEqual(self.api.get(path).status_code, 401)
        self.api.force_authenticate(self.other_student)
        self.assertEqual(self.api.get(path).status_code, 404)
        self.api.force_authenticate(self.student)
        now = timezone.now()
        self.session.starts_at = now + timedelta(minutes=20)
        self.session.ends_at = now + timedelta(hours=1)
        self.session.join_url = 'https://meet.google.com/abc-defg-hij'
        self.session.save()
        result = self.api.get(path).json()
        self.assertEqual(result['provider'], 'Google Meet')
        self.assertEqual(result['join_state'], 'upcoming')
        self.assertIsNone(result['join_url'])
        classes = self.api.get(reverse('student-live-classes')).json()['results']
        self.assertEqual([item['id'] for item in classes], [self.session.pk])
        self.assertIsNone(classes[0]['join_url'])
        with patch('apps.batches.views.timezone.now', return_value=now + timedelta(minutes=10)):
            self.assertEqual(self.api.get(path).json()['join_url'], self.session.join_url)
        self.session.cancelled = True
        self.session.save(update_fields=['cancelled'])
        self.assertIsNone(self.api.get(path).json()['join_url'])
        self.student_enrollment.revoked_at = now
        self.student_enrollment.save(update_fields=['revoked_at'])
        self.assertEqual(self.api.get(path).status_code, 404)

    def test_student_class_feed_supports_ist_ranges_scopes_and_real_batch_details(self):
        now = timezone.now()
        future = Session.objects.create(
            batch=self.online, title='Future functions class', starts_at=now + timedelta(days=3),
            ends_at=now + timedelta(days=3, hours=1), join_url='https://meet.google.com/abc-defg-hij',
        )
        past = Session.objects.create(
            batch=self.online, title='Past functions class', starts_at=now - timedelta(days=3),
            ends_at=now - timedelta(days=3) + timedelta(hours=1),
        )
        cancelled = Session.objects.create(
            batch=self.online, title='Cancelled functions class', starts_at=now + timedelta(days=2),
            ends_at=now + timedelta(days=2, hours=1), cancelled=True,
        )
        self.member.starts_at = past.starts_at - timedelta(hours=1)
        self.member.save(update_fields=['starts_at'])
        self.api.force_authenticate(self.student)
        classes = reverse('student-live-classes')

        row = self.api.get(classes + '?scope=upcoming&page_size=1').json()['results'][0]
        self.assertEqual(row['id'], self.session.pk)
        self.assertEqual(row['course_title'], self.course.name)
        self.assertEqual(row['course_slug'], self.course.slug)
        self.assertEqual(row['batch_id'], self.online.pk)
        self.assertEqual(row['instructor'], self.trainer.username)
        self.assertIsNone(row['join_url'])

        future_date = timezone.localtime(future.starts_at).date().isoformat()
        future_result = self.api.get(classes + f'?from={future_date}&to={future_date}').json()
        self.assertEqual([item['id'] for item in future_result['results']], [future.pk])
        filtered = self.api.get(classes + f'?from={future_date}&to={future_date}&course={self.course.pk}&batch={self.online.pk}&mode=online').json()
        self.assertEqual([item['id'] for item in filtered['results']], [future.pk])
        cancelled_date = timezone.localtime(cancelled.starts_at).date().isoformat()
        cancelled_result = self.api.get(classes + f'?from={cancelled_date}&to={cancelled_date}').json()
        self.assertEqual(cancelled_result['results'][0]['join_state'], 'cancelled')
        next_on_cancelled_date = self.api.get(classes + f'?next=1&from={cancelled_date}&to={cancelled_date}').json()
        self.assertEqual(next_on_cancelled_date['count'], 0)
        past_date = timezone.localtime(past.starts_at).date().isoformat()
        past_result = self.api.get(classes + f'?scope=past&from={past_date}&to={past_date}').json()
        self.assertEqual([item['id'] for item in past_result['results']], [past.pk])
        self.assertEqual(self.api.get(classes + '?scope=invalid').status_code, 400)

        self.api.force_authenticate(self.other_student)
        self.assertEqual(self.api.get(classes + f'?from={future_date}&to={future_date}').json()['count'], 0)

    @override_settings(CLASS_EMAIL_ENABLED=False, CLASS_PUSH_ENABLED=False)
    def test_inbox_is_private_and_reminder_generation_is_idempotent(self):
        now = timezone.now()
        self.session.starts_at = now + timedelta(minutes=10)
        self.session.ends_at = now + timedelta(hours=1)
        self.session.save()
        queue_reminders(now)
        queue_reminders(now)
        self.assertFalse(ClassDelivery.objects.exists())
        with self.assertNumQueries(0):
            dispatch()
        notice = ClassNotification.objects.get()
        self.assertEqual(notice.user, self.student)
        self.assertEqual(notice.kind, ClassNotification.Kind.REMINDER)
        inbox = reverse('class-notifications')
        read = reverse('class-notification-read', args=[notice.pk])
        self.api.force_authenticate(self.other_student)
        self.assertEqual(self.api.get(inbox).json()['count'], 0)
        self.assertEqual(self.api.post(read).status_code, 404)
        self.api.force_authenticate(self.student)
        self.assertEqual(self.api.get(inbox).json()['unread_count'], 1)
        self.assertEqual(self.api.post(read).status_code, 204)
        self.assertEqual(self.api.post(read).status_code, 204)
        self.assertEqual(self.api.get(inbox).json()['unread_count'], 0)

    def test_logout_can_only_unregister_a_device_owned_by_the_token_user(self):
        own = ExpoDevice.objects.create(user=self.student, token='ExpoPushToken[own_device]')
        other = ExpoDevice.objects.create(user=self.other_student, token='ExpoPushToken[other_device]')
        logout = reverse('auth-logout')
        self.assertEqual(self.api.post(logout, {
            'refresh': str(RefreshToken.for_user(self.student)), 'device_token': other.token,
        }, format='json').status_code, 204)
        self.assertTrue(ExpoDevice.objects.filter(pk=other.pk).exists())
        self.assertEqual(self.api.post(logout, {
            'refresh': str(RefreshToken.for_user(self.student)), 'device_token': own.token,
        }, format='json').status_code, 204)
        self.assertFalse(ExpoDevice.objects.filter(pk=own.pk).exists())

    @override_settings(
        CLASS_EMAIL_ENABLED=True, CLASS_PUSH_ENABLED=True,
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    )
    def test_opted_in_transports_are_dispatched_once_and_invalid_push_device_is_removed(self):
        self.student.email = 'student@example.com'
        self.student.save(update_fields=['email'])
        self.api.force_authenticate(self.student)
        settings_path = reverse('class-notification-settings')
        self.assertEqual(self.api.patch(settings_path, {'email_enabled': True}, format='json').status_code, 200)
        self.assertTrue(ClassNotificationPreference.objects.get(user=self.student).email_enabled)
        token = 'ExpoPushToken[test_device_one]'
        device_path = reverse('class-notification-device')
        self.assertEqual(self.api.post(device_path, {'token': token}, format='json').status_code, 204)
        device = ExpoDevice.objects.get(user=self.student)
        notify_class(self.session, ClassNotification.Kind.SCHEDULED, 'scheduled')
        notify_class(self.session, ClassNotification.Kind.SCHEDULED, 'scheduled')
        self.assertEqual(ClassDelivery.objects.count(), 2)
        with patch('apps.batches.notifications._request_expo', return_value={'status': 'ok', 'id': 'ticket-one'}) as send:
            dispatch()
            dispatch()
        send.assert_called_once()
        self.assertEqual(send.call_args.args[1]['to'], token)
        self.assertNotIn(self.session.join_url, str(send.call_args))
        self.assertEqual(len(mail.outbox), 1)
        self.assertNotIn(self.session.join_url, mail.outbox[0].body)
        now = timezone.now() + timedelta(minutes=20)
        with patch('apps.batches.notifications._request_expo', return_value={
            'ticket-one': {'status': 'error', 'details': {'error': 'DeviceNotRegistered'}},
        }):
            check_push_receipts(now)
        self.assertFalse(ExpoDevice.objects.filter(pk=device.pk).exists())

    @override_settings(CLASS_PUSH_ENABLED=True)
    def test_receipt_for_reassigned_device_is_finalized_without_removing_it(self):
        now = timezone.now()
        device = ExpoDevice.objects.create(user=self.student, token='ExpoPushToken[reassigned]')
        notify_class(self.session, ClassNotification.Kind.SCHEDULED, 'scheduled')
        delivery = ClassDelivery.objects.get(device=device)
        delivery.ticket = 'old-owner-ticket'
        delivery.sent_at = now - timedelta(minutes=20)
        delivery.save(update_fields=['ticket', 'sent_at'])
        ExpoDevice.objects.filter(pk=device.pk).update(user=self.other_student)

        receipt = {'old-owner-ticket': {'status': 'error', 'details': {'error': 'DeviceNotRegistered'}}}
        with patch('apps.batches.notifications._request_expo', return_value=receipt) as provider:
            check_push_receipts(now)
            check_push_receipts(now)

        provider.assert_called_once()
        delivery.refresh_from_db()
        self.assertEqual(delivery.receipt_checked_at, now)
        self.assertTrue(ExpoDevice.objects.filter(pk=device.pk, user=self.other_student).exists())
