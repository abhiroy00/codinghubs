from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog
from apps.accounts.roles import EDUCATORS_GROUP, MENTORS_GROUP, PLACEMENT_GROUP, workspace_roles

User = get_user_model()
PASSWORD = 'S3cure-pass!'


class WorkspaceRoleTests(TestCase):
    def setUp(self):
        cache.clear()  # the login throttle is cache-backed
        self.root = User.objects.create_superuser('root', email='root@example.com', password=PASSWORD)
        self.admin = User.objects.create_user('ops', email='ops@example.com', password=PASSWORD, is_staff=True)
        self.mentor = User.objects.create_user('mentor', email='mentor@example.com', password=PASSWORD)
        self.mentor.groups.add(Group.objects.create(name=MENTORS_GROUP))
        self.teacher = User.objects.create_user('teacher', password=PASSWORD)
        self.teacher.groups.add(Group.objects.create(name=EDUCATORS_GROUP))
        self.student = User.objects.create_user('learner', email='learner@example.com', password=PASSWORD)

    def client_for(self, identifier):
        client = APIClient()
        response = client.post('/api/admin/login/', {'identifier': identifier, 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200, identifier)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        return client, response.data['roles']

    def test_roles_come_from_flags_and_groups(self):
        self.assertEqual(workspace_roles(self.root), ['super_admin', 'admin'])
        self.assertEqual(workspace_roles(self.admin), ['admin'])
        self.assertEqual(workspace_roles(self.mentor), ['mentor'])
        self.assertEqual(workspace_roles(self.teacher), ['instructor'])
        self.assertEqual(workspace_roles(self.student), [])
        self.mentor.is_active = False
        self.assertEqual(workspace_roles(self.mentor), [])

    def test_every_panel_role_signs_in_by_email_or_username_and_students_cannot(self):
        self.assertEqual(self.client_for('teacher')[1], ['instructor'])
        self.assertEqual(self.client_for('MENTOR@example.com')[1], ['mentor'])
        self.assertEqual(self.client_for('ops')[1], ['admin'])
        cache.clear()  # stay under the five-per-minute login throttle
        for identifier in ('learner', 'learner@example.com', 'nobody'):
            response = APIClient().post('/api/admin/login/', {'identifier': identifier, 'password': PASSWORD}, format='json')
            self.assertEqual((response.status_code, response.data), (401, {'detail': 'Invalid sign-in credentials.'}))

    def test_workspace_identity_lists_roles_and_staff_data_stays_staff_only(self):
        client, _ = self.client_for('mentor')
        identity = client.get('/api/lms/v1/workspace/').json()
        self.assertEqual((identity['roles'], identity['staff'], identity['educator']), (['mentor'], False, False))
        for url in ('stats', 'users', 'leads', 'audit-log'):
            self.assertEqual(client.get(f'/api/admin/{url}/').status_code, 403, url)
        student = APIClient()
        student.force_authenticate(self.student)
        self.assertEqual(student.get('/api/lms/v1/workspace/').status_code, 403)

    def test_mentor_can_change_own_password(self):
        client, _ = self.client_for('mentor')
        response = client.post('/api/admin/change-password/', {'current_password': PASSWORD, 'new_password': 'An0ther-secret!'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.mentor.refresh_from_db()
        self.assertTrue(self.mentor.check_password('An0ther-secret!'))

    def test_super_admin_assigns_roles_with_an_audit_record(self):
        client, _ = self.client_for('root')
        url = f'/api/admin/users/{self.student.pk}/roles/'
        response = client.put(url, {'roles': ['placement_officer', 'instructor']}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['roles'], ['instructor', 'placement_officer'])
        self.assertTrue(self.student.groups.filter(name=PLACEMENT_GROUP).exists())
        self.assertEqual(client.get('/api/admin/users/', {'role': 'placement_officer'}).data['results'][0]['username'], 'learner')

        client.put(url, {'roles': ['admin']}, format='json')
        self.student.refresh_from_db()
        self.assertTrue(self.student.is_staff)
        self.assertEqual(workspace_roles(self.student), ['admin'])
        entries = list(AuditLog.objects.filter(target_id=str(self.student.pk)).order_by('pk'))
        self.assertEqual([e.changes['after'] for e in entries], [['instructor', 'placement_officer'], ['admin']])
        self.assertEqual({(e.actor, e.action, e.target_type) for e in entries}, {(self.root, 'user.roles_changed', 'accounts.user')})

        # Repeating the same roles changes nothing and writes no entry.
        client.put(url, {'roles': ['admin']}, format='json')
        self.assertEqual(AuditLog.objects.count(), 2)
        log = client.get('/api/admin/audit-log/', {'q': str(self.student.pk)}).data
        self.assertEqual((log['count'], log['results'][0]['actor']), (2, 'root'))
        self.assertEqual(client.get('/api/admin/audit-log/', {'q': 'root'}).data['count'], 2)
        self.assertEqual(client.get('/api/admin/audit-log/', {'action': 'user.created'}).data['count'], 0)

    def test_role_changes_are_limited_to_super_admins_and_other_accounts(self):
        admin, _ = self.client_for('ops')
        self.assertEqual(admin.put(f'/api/admin/users/{self.student.pk}/roles/', {'roles': ['admin']}, format='json').status_code, 403)
        root, _ = self.client_for('root')
        for target in (self.root, User.objects.create_superuser('root2', password=PASSWORD)):
            self.assertEqual(root.put(f'/api/admin/users/{target.pk}/roles/', {'roles': []}, format='json').status_code, 400)
        self.assertEqual(root.put(f'/api/admin/users/{self.student.pk}/roles/', {'roles': ['super_admin']}, format='json').status_code, 400)
        self.assertEqual(root.put('/api/admin/users/999999/roles/', {'roles': []}, format='json').status_code, 404)
        self.assertFalse(AuditLog.objects.exists())

    def test_removed_role_takes_effect_on_the_next_request(self):
        client, _ = self.client_for('mentor')
        self.assertEqual(client.get('/api/lms/v1/workspace/').status_code, 200)
        root, _ = self.client_for('root')
        root.put(f'/api/admin/users/{self.mentor.pk}/roles/', {'roles': []}, format='json')
        self.assertEqual(client.get('/api/lms/v1/workspace/').status_code, 403)
