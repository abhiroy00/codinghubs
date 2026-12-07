import uuid
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from apps.shop.storage import private_storage


class User(AbstractUser):
    phone = models.CharField(max_length=20, blank=True)
    avatar_url = models.URLField(max_length=2048, blank=True, editable=False)
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True, editable=False)

    def __str__(self):
        return self.username


class LoginSession(models.Model):
    """Revocable browser session. Only the digest of its random secret is stored."""
    token_hash = models.CharField(max_length=64, primary_key=True, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='login_sessions')
    created_at = models.DateTimeField(auto_now_add=True)


class InterviewState(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='interview_state')
    resource = models.CharField(max_length=500)
    bookmarked = models.BooleanField(default=False)
    completed = models.BooleanField(default=False)
    viewed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'resource'], name='interview_state_owner_resource')]
        ordering = ['-viewed_at', '-updated_at']


class AuditLog(models.Model):
    """Append-only record of sensitive staff actions: who did what to which record."""
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    action = models.CharField(max_length=64, db_index=True)
    target_type = models.CharField(max_length=64)
    target_id = models.CharField(max_length=64)
    changes = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        indexes = [models.Index(fields=['target_type', 'target_id'], name='accounts_audit_target')]

    def __str__(self):
        return f'{self.action} {self.target_type}:{self.target_id}'

    @classmethod
    def record(cls, actor, action, target, changes=None):
        return cls.objects.create(actor=actor if getattr(actor, 'is_authenticated', False) else None, action=action,
                                  target_type=target._meta.label_lower, target_id=str(target.pk), changes=changes or {})


def profile_photo_path(instance, filename):
    return f'profiles/{instance.user_id}/photo-{uuid.uuid4().hex}.jpg'


def profile_resume_path(instance, filename):
    return f'profiles/{instance.user_id}/resume-{uuid.uuid4().hex}.pdf'


class StudentProfile(models.Model):
    """A learner's own career profile. Files live in private storage and are served only to their owner."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='student_profile')
    headline = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=80, blank=True)
    about = models.TextField(max_length=1500, blank=True)
    # Lists of small objects validated by StudentProfileSerializer.
    education = models.JSONField(default=list, blank=True)
    experience = models.JSONField(default=list, blank=True)
    skills = models.JSONField(default=list, blank=True)
    career_interests = models.JSONField(default=list, blank=True)
    github_url = models.URLField(max_length=200, blank=True)
    linkedin_url = models.URLField(max_length=200, blank=True)
    portfolio_url = models.URLField(max_length=200, blank=True)
    photo = models.FileField(storage=private_storage, upload_to=profile_photo_path, max_length=200, blank=True)
    resume = models.FileField(storage=private_storage, upload_to=profile_resume_path, max_length=200, blank=True)
    resume_name = models.CharField(max_length=120, blank=True)
    resume_size = models.PositiveIntegerField(default=0)
    resume_uploaded_at = models.DateTimeField(null=True, blank=True)
    # How many days a week the learner aims to study; the dashboard shows progress against it.
    weekly_goal_days = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1), MaxValueValidator(7)])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Profile of {self.user}'


@receiver(post_delete, sender=StudentProfile)
def delete_profile_files(sender, instance, **kwargs):
    """Remove the photo and resume from private storage when the profile (or its account) is deleted."""
    for field in (instance.photo, instance.resume):
        if field.name:
            name, storage = field.name, field.storage
            transaction.on_commit(lambda name=name, storage=storage: storage.delete(name))
