"""Scoping and the bulk CSV import shared by the admin panel API."""
import csv
import io
import secrets

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils.text import slugify

from apps.accounts.models import AuditLog
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from .models import Organization, OrganizationMember

MAX_ROWS = 1000
MAX_BYTES = 1024 * 1024
COLUMNS = ('email', 'first_name', 'last_name', 'role', 'course')


def visible_organizations(user):
    """Platform admins see every organization; an organization admin sees only the ones they administer."""
    if user.is_staff:
        return Organization.objects.all()
    # A subquery, not a join, so member counts on the result still include every member.
    administered = OrganizationMember.objects.filter(user=user, role=OrganizationMember.Role.ADMIN).values('organization_id')
    return Organization.objects.filter(pk__in=administered, is_active=True)


def is_platform_admin(user):
    return bool(user.is_authenticated and user.is_active and user.is_staff)


class CsvError(Exception):
    """The file itself cannot be read; row problems are reported per row instead."""


def read_rows(upload):
    if upload.size > MAX_BYTES:
        raise CsvError('The CSV file must be 1 MB or smaller.')
    try:
        text = upload.read().decode('utf-8-sig')
    except UnicodeDecodeError:
        raise CsvError('Save the file as CSV UTF-8 and upload it again.') from None
    reader = csv.DictReader(io.StringIO(text))
    headers = [(name or '').strip().lower() for name in reader.fieldnames or []]
    if 'email' not in headers:
        raise CsvError('The first row must contain column names, including email.')
    unknown = sorted(set(headers) - set(COLUMNS) - {''})
    if unknown:
        raise CsvError(f'Unknown columns: {", ".join(unknown)}. Use {", ".join(COLUMNS)}.')
    reader.fieldnames = headers
    rows = []
    for line, row in enumerate(reader, start=2):
        if len(rows) == MAX_ROWS:
            raise CsvError(f'Import at most {MAX_ROWS} rows at a time.')
        values = {key: (row.get(key) or '').strip() for key in COLUMNS}
        if any(values.values()):
            rows.append((line, values))
    if not rows:
        raise CsvError('The file has no learner rows.')
    return rows


def plan_import(organization, actor, rows):
    """Check every row and describe what applying it would do. Nothing is written here."""
    users = get_user_model()
    platform = is_platform_admin(actor)
    courses = {course.slug: course for course in Course.objects.filter(slug__in={v['course'] for _, v in rows if v['course']})}
    seen, plan = set(), []
    for line, values in rows:
        email = values['email'].lower()
        item = {'line': line, 'email': email, 'name': f"{values['first_name']} {values['last_name']}".strip(),
                'role': values['role'].lower() or OrganizationMember.Role.LEARNER, 'course': values['course'] or None,
                'account': None, 'membership': None, 'enrollment': None, 'error': ''}
        plan.append(item)
        try:
            validate_email(email)
        except ValidationError:
            item['error'] = 'Enter a valid email address.'
            continue
        if email in seen:
            item['error'] = 'This email appears more than once in the file.'
            continue
        seen.add(email)
        if item['role'] not in OrganizationMember.Role.values:
            item['error'] = 'Role must be learner or admin.'
            continue
        if item['role'] == OrganizationMember.Role.ADMIN and not platform:
            item['error'] = 'Only Coding Hub admins can add organization admins.'
            continue
        if item['course'] and not platform:
            item['error'] = 'Only Coding Hub admins can enroll learners in courses.'
            continue
        if item['course'] and item['course'] not in courses:
            item['error'] = 'No course has this slug.'
            continue
        matches = list(users.objects.filter(email__iexact=email)[:2])
        if len(matches) > 1:
            item['error'] = 'Several accounts use this email. Add this learner by username instead.'
            continue
        user = matches[0] if matches else None
        if user and (user.is_staff or user.is_superuser):
            item['error'] = 'This email belongs to a staff account.'
            continue
        item['account'] = 'existing' if user else 'create'
        membership = OrganizationMember.objects.filter(organization=organization, user=user).first() if user else None
        item['membership'] = 'add' if not membership else 'update' if membership.role != item['role'] else 'unchanged'
        if item['course']:
            enrolled = user and Enrollment.objects.filter(user=user, course=courses[item['course']]).exists()
            item['enrollment'] = 'unchanged' if enrolled else 'grant'
        item['_user'], item['_course'] = user, courses.get(item['course'])
    return plan


def unique_username(email):
    base = slugify(email.split('@')[0])[:20] or 'learner'
    users = get_user_model()
    candidate = base
    while users.objects.filter(username=candidate).exists():
        candidate = f'{base}-{secrets.token_hex(3)}'
    return candidate


@transaction.atomic
def apply_import(organization, actor, plan):
    """Apply a plan with no row errors. New accounts get no usable password; learners set one with Forgot password."""
    users = get_user_model()
    summary = {'accounts_created': 0, 'members_added': 0, 'members_updated': 0, 'enrollments_granted': 0}
    for item in plan:
        user = item['_user']
        if user is None:
            first, _, last = item['name'].partition(' ')
            user = users.objects.create_user(unique_username(item['email']), email=item['email'], first_name=first[:150], last_name=last[:150])
            user.set_unusable_password()
            user.save(update_fields=['password'])
            AuditLog.record(actor, 'user.created_by_import', user, {'organization': organization.pk})
            summary['accounts_created'] += 1
        member, created = OrganizationMember.objects.get_or_create(
            organization=organization, user=user, defaults={'role': item['role'], 'added_by': actor})
        if created:
            summary['members_added'] += 1
        elif member.role != item['role']:
            member.role = item['role']
            member.save(update_fields=['role'])
            summary['members_updated'] += 1
        if item['_course'] and not Enrollment.objects.filter(user=user, course=item['_course']).exists():
            enrollment = Enrollment.objects.create(user=user, course=item['_course'], granted_by=actor)
            AuditLog.record(actor, 'enrollment.granted', enrollment, {'organization': organization.pk, 'course': item['_course'].slug})
            summary['enrollments_granted'] += 1
    AuditLog.record(actor, 'organization.members_imported', organization, summary)
    return summary


def public_plan(plan):
    return [{key: value for key, value in item.items() if not key.startswith('_')} for item in plan]
