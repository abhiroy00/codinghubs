from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog
from apps.accounts.roles import workspace_roles
from apps.courses.models import Course, CourseCategory
from apps.enrollments.access import eligible_enrollments
from apps.enrollments.models import Enrollment
from .models import Organization, OrganizationMember

User = get_user_model()
BASE = '/api/admin/organizations/'


def csv(text, name='learners.csv'):
    return SimpleUploadedFile(name, text.encode('utf-8'), content_type='text/csv')


class OrganizationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user('ops', email='ops@example.com', is_staff=True)
        self.college = Organization.objects.create(name='North College', slug='north-college', kind='college')
        self.company = Organization.objects.create(name='Acme Corp', slug='acme', kind='corporate')
        self.org_admin = User.objects.create_user('principal', email='principal@north.edu')
        OrganizationMember.objects.create(organization=self.college, user=self.org_admin, role='admin')
        self.existing = User.objects.create_user('meera', email='Meera@North.edu')
        category = CourseCategory.objects.create(slug='ai', name='AI')
        self.course = Course.objects.create(category=category, slug='generative-ai', name='Generative AI')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def test_organization_admin_role_and_isolation(self):
        self.assertEqual(workspace_roles(self.org_admin), ['organization_admin'])
        client = self.client_for(self.org_admin)
        listing = client.get(BASE).data
        self.assertEqual([(row['name'], row['member_count']) for row in listing['results']], [('North College', 1)])
        OrganizationMember.objects.create(organization=self.college, user=self.existing)
        self.assertEqual(client.get(BASE).data['results'][0]['member_count'], 2)
        self.assertEqual(client.get(f'{BASE}{self.company.pk}/').status_code, 404)
        self.assertEqual(client.get(f'{BASE}{self.company.pk}/members/').status_code, 404)
        self.assertEqual(client.post(f'{BASE}{self.company.pk}/members/import/', {'file': csv('email\na@b.com\n')}).status_code, 404)
        self.assertEqual(client.post(BASE, {'name': 'Mine', 'kind': 'college'}, format='json').status_code, 403)
        self.assertEqual(client.patch(f'{BASE}{self.college.pk}/', {'name': 'Renamed'}, format='json').status_code, 403)

        self.college.is_active = False
        self.college.save(update_fields=['is_active'])
        self.assertEqual(workspace_roles(self.org_admin), [])
        self.assertEqual(client.get(BASE).status_code, 403)
        student = self.client_for(self.existing)
        self.assertEqual(student.get(BASE).status_code, 403)

    def test_platform_admin_creates_and_updates_with_audit(self):
        client = self.client_for(self.staff)
        created = client.post(BASE, {'name': 'South Institute of Technology', 'kind': 'college', 'city': 'Pune'}, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual((created.data['slug'], created.data['member_count']), ('south-institute-of-technology', 0))
        self.assertEqual(client.post(BASE, {'name': 'Dup', 'slug': 'acme', 'kind': 'college'}, format='json').status_code, 400)
        updated = client.patch(f"{BASE}{created.data['id']}/", {'is_active': False}, format='json')
        self.assertFalse(updated.data['is_active'])
        self.assertEqual(list(AuditLog.objects.order_by('pk').values_list('action', flat=True)),
                         ['organization.created', 'organization.updated'])

    def test_add_and_remove_members_respect_roles(self):
        admin = self.client_for(self.org_admin)
        url = f'{BASE}{self.college.pk}/members/'
        self.assertEqual(admin.post(url, {'identifier': 'meera@north.edu'}, format='json').status_code, 201)
        self.assertEqual(admin.post(url, {'identifier': 'meera'}, format='json').status_code, 400)
        self.assertEqual(admin.post(url, {'identifier': 'nobody@north.edu'}, format='json').status_code, 400)
        self.assertEqual(admin.post(url, {'identifier': 'ops'}, format='json').status_code, 400)
        other = User.objects.create_user('kiran')
        self.assertEqual(admin.post(url, {'identifier': 'kiran', 'role': 'admin'}, format='json').status_code, 403)
        self.assertFalse(OrganizationMember.objects.filter(user=other).exists())
        principal = OrganizationMember.objects.get(user=self.org_admin)
        self.assertEqual(admin.delete(f'{url}{principal.pk}/').status_code, 403)
        meera = OrganizationMember.objects.get(user=self.existing)
        self.assertEqual(admin.delete(f'{url}{meera.pk}/').status_code, 204)
        listing = admin.get(url, {'role': 'admin'}).data
        self.assertEqual([row['username'] for row in listing['results']], ['principal'])

    def test_import_previews_then_applies_accounts_memberships_and_enrollments(self):
        client = self.client_for(self.staff)
        url = f'{BASE}{self.college.pk}/members/import/'
        body = ('Email,First_Name,Last_Name,Role,Course\n'
                'meera@north.edu,Meera,Shah,,generative-ai\n'
                'arjun@north.edu,Arjun,Rao,learner,\n'
                'hod@north.edu,Head,Dept,admin,\n'
                '\n')
        preview = client.post(url, {'file': csv('﻿' + body)}, format='multipart')
        self.assertEqual(preview.status_code, 200, preview.data)
        self.assertEqual((preview.data['errors'], preview.data['applied']), (0, False))
        self.assertEqual([(r['account'], r['membership'], r['enrollment']) for r in preview.data['rows']],
                         [('existing', 'add', 'grant'), ('create', 'add', None), ('create', 'add', None)])
        self.assertFalse(User.objects.filter(email='arjun@north.edu').exists())

        applied = client.post(url, {'file': csv(body), 'apply': 'true'}, format='multipart')
        self.assertEqual(applied.status_code, 200, applied.data)
        self.assertEqual(applied.data['summary'], {'accounts_created': 2, 'members_added': 3, 'members_updated': 0, 'enrollments_granted': 1})
        arjun = User.objects.get(email='arjun@north.edu')
        self.assertFalse(arjun.has_usable_password())
        self.assertEqual((arjun.first_name, arjun.last_name), ('Arjun', 'Rao'))
        self.assertEqual(workspace_roles(User.objects.get(email='hod@north.edu')), ['organization_admin'])
        enrollment = Enrollment.objects.get(user=self.existing, course=self.course)
        self.assertEqual(enrollment.granted_by, self.staff)
        self.assertTrue(eligible_enrollments().filter(pk=enrollment.pk).exists())
        self.assertEqual(AuditLog.objects.filter(action='user.created_by_import').count(), 2)
        self.assertEqual(AuditLog.objects.filter(action='enrollment.granted').count(), 1)

        again = client.post(url, {'file': csv(body), 'apply': 'true'}, format='multipart')
        self.assertEqual(again.data['summary'], {'accounts_created': 0, 'members_added': 0, 'members_updated': 0, 'enrollments_granted': 0})

    def test_import_reports_row_errors_and_applies_nothing(self):
        client = self.client_for(self.org_admin)
        url = f'{BASE}{self.college.pk}/members/import/'
        body = ('email,role,course\n'
                'not-an-email,,\n'
                'a@north.edu,,\n'
                'A@north.edu,,\n'
                'b@north.edu,admin,\n'
                'c@north.edu,,generative-ai\n'
                'ops@example.com,,\n'
                'd@north.edu,teacher,\n')
        result = client.post(url, {'file': csv(body), 'apply': 'true'}, format='multipart')
        self.assertEqual(result.status_code, 400)
        errors = [row['error'] for row in result.data['rows']]
        self.assertEqual(errors, ['Enter a valid email address.', '', 'This email appears more than once in the file.',
                                  'Only Coding Hub admins can add organization admins.', 'Only Coding Hub admins can enroll learners in courses.',
                                  'This email belongs to a staff account.', 'Role must be learner or admin.'])
        self.assertFalse(User.objects.filter(email='a@north.edu').exists())
        self.assertFalse(AuditLog.objects.exists())

    def test_import_rejects_unreadable_files(self):
        client = self.client_for(self.staff)
        url = f'{BASE}{self.college.pk}/members/import/'
        cases = [
            SimpleUploadedFile('x.csv', 'naam\nmeera\n'.encode()),
            SimpleUploadedFile('x.csv', 'email,phone\na@b.com,1\n'.encode()),
            SimpleUploadedFile('x.csv', 'email\n'.encode()),
            SimpleUploadedFile('x.csv', b'\xff\xfe\x00email'),
            SimpleUploadedFile('x.csv', ('email\n' + 'a@b.com\n' * 1001).encode()),
        ]
        for upload in cases:
            self.assertEqual(client.post(url, {'file': upload}, format='multipart').status_code, 400)
        self.assertEqual(client.post(url, {}, format='multipart').status_code, 400)
