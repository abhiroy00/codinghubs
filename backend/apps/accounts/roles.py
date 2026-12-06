EDUCATORS_GROUP = 'Educators'
MENTORS_GROUP = 'Mentors'
PLACEMENT_GROUP = 'Placement Officers'

# Workspace roles that live in Django groups. `admin` is the staff flag and `super_admin` the superuser flag.
GROUP_ROLES = {'instructor': EDUCATORS_GROUP, 'mentor': MENTORS_GROUP, 'placement_officer': PLACEMENT_GROUP}
# Roles a Super Admin may grant from the admin panel. Superuser status stays a Django-level decision.
ASSIGNABLE_ROLES = ('admin', *GROUP_ROLES)


def is_educator(user):
    return user.is_authenticated and user.is_active and user.groups.filter(name=EDUCATORS_GROUP).exists()


def workspace_roles(user):
    """Admin panel roles from current flags and groups. An empty list means the account cannot use the panel."""
    if not (user and user.is_authenticated and user.is_active):
        return []
    roles = []
    if user.is_superuser:
        roles.append('super_admin')
    if user.is_staff:
        roles.append('admin')
    groups = set(user.groups.filter(name__in=GROUP_ROLES.values()).values_list('name', flat=True))
    roles += [role for role, group in GROUP_ROLES.items() if group in groups]
    if user.organization_memberships.filter(role='admin', organization__is_active=True).exists():
        roles.append('organization_admin')
    return roles
