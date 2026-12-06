from django.conf import settings
from django.db import models


class Organization(models.Model):
    """A college or company partner whose learners and reports are kept separate from other partners."""
    class Kind(models.TextChoices):
        COLLEGE = 'college', 'College'
        CORPORATE = 'corporate', 'Corporate'

    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=80, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    city = models.CharField(max_length=80, blank=True)
    contact_email = models.EmailField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name', 'pk']

    def __str__(self):
        return self.name


class OrganizationMember(models.Model):
    class Role(models.TextChoices):
        ADMIN = 'admin', 'Organization admin'
        LEARNER = 'learner', 'Learner'

    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='members')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='organization_memberships')
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.LEARNER)
    added_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['organization', 'user__username']
        constraints = [models.UniqueConstraint(fields=['organization', 'user'], name='organization_member_once')]
        indexes = [models.Index(fields=['user', 'role'], name='organization_member_role')]

    def __str__(self):
        return f'{self.user} in {self.organization} ({self.role})'
