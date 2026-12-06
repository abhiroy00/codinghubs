from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.accounts.roles import EDUCATORS_GROUP, is_educator
from apps.enrollments.access import eligible_enrollments


class Classroom(models.Model):
    name = models.CharField(max_length=120, unique=True)
    address = models.TextField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Batch(models.Model):
    class Mode(models.TextChoices):
        ONLINE = 'online', 'Online'
        OFFLINE = 'offline', 'Offline'

    name = models.CharField(max_length=120)
    course = models.ForeignKey('courses.Course', on_delete=models.PROTECT, related_name='batches')
    mode = models.CharField(max_length=7, choices=Mode.choices)
    classroom = models.ForeignKey(Classroom, on_delete=models.PROTECT, null=True, blank=True)
    trainer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='training_batches',
        limit_choices_to={'is_active': True, 'groups__name': EDUCATORS_GROUP},
    )
    # A partner batch belongs to one organization; its learners and reports stay with that partner.
    organization = models.ForeignKey('organizations.Organization', on_delete=models.PROTECT, null=True, blank=True, related_name='batches')
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name', 'pk']
        verbose_name_plural = 'batches'
        constraints = [
            models.UniqueConstraint(fields=['course', 'name'], name='batch_unique_course_name'),
            models.CheckConstraint(
                condition=Q(mode='online', classroom__isnull=True) | Q(mode='offline', classroom__isnull=False),
                name='batch_mode_classroom_match',
            ),
        ]

    def __str__(self):
        return self.name

    def clean(self):
        if self.mode == self.Mode.ONLINE and self.classroom_id:
            raise ValidationError({'classroom': 'Online batches do not use a classroom.'})
        if self.mode == self.Mode.OFFLINE and not self.classroom_id:
            raise ValidationError({'classroom': 'Choose a classroom for an offline batch.'})
        if self.classroom_id and self.is_active and not self.classroom.is_active:
            raise ValidationError({'classroom': 'Choose an active classroom or archive this batch.'})
        if self.trainer_id and self.is_active and not is_educator(self.trainer):
            raise ValidationError({'trainer': 'Choose an active account in the Educators group.'})


class BatchMembership(models.Model):
    batch = models.ForeignKey(Batch, on_delete=models.PROTECT, related_name='memberships')
    enrollment = models.ForeignKey('enrollments.Enrollment', on_delete=models.PROTECT, related_name='batch_memberships')
    starts_at = models.DateTimeField(default=timezone.now)
    ends_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-starts_at', '-pk']
        constraints = [
            models.UniqueConstraint(
                fields=['enrollment'], condition=Q(ends_at__isnull=True), name='batch_one_open_membership',
            ),
            models.CheckConstraint(
                condition=Q(ends_at__isnull=True) | Q(ends_at__gt=models.F('starts_at')),
                name='batch_membership_positive_duration',
            ),
        ]

    def __str__(self):
        return f'{self.enrollment.user} / {self.batch}'

    def covers(self, starts_at):
        return self.starts_at <= starts_at and (self.ends_at is None or starts_at < self.ends_at)

    def clean(self):
        if not self.batch_id or not self.enrollment_id or self.starts_at is None:
            return
        if self.batch.course_id != self.enrollment.course_id:
            raise ValidationError({'enrollment': 'The enrollment must be for the batch course.'})
        if self._state.adding:
            if not self.batch.is_active:
                raise ValidationError({'batch': 'Choose an active batch.'})
            if not eligible_enrollments().filter(pk=self.enrollment_id).exists():
                raise ValidationError({'enrollment': 'This enrollment does not have active LMS access.'})
        if self.ends_at and self.ends_at <= self.starts_at:
            raise ValidationError({'ends_at': 'End time must follow the start time.'})
        other = type(self).objects.filter(enrollment_id=self.enrollment_id).exclude(pk=self.pk)
        other = other.filter(Q(ends_at__isnull=True) | Q(ends_at__gt=self.starts_at))
        if self.ends_at:
            other = other.filter(starts_at__lt=self.ends_at)
        if other.exists():
            raise ValidationError({'ends_at': 'This assignment overlaps another batch assignment.'})
        if self.pk and self.ends_at and self.attendance.filter(session__starts_at__gte=self.ends_at).exists():
            raise ValidationError({'ends_at': 'The end time would exclude existing attendance.'})


class Session(models.Model):
    batch = models.ForeignKey(Batch, on_delete=models.PROTECT, related_name='sessions')
    title = models.CharField(max_length=150)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    join_url = models.URLField(blank=True)
    cancelled = models.BooleanField(default=False)

    class Meta:
        ordering = ['starts_at', 'pk']
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=models.F('starts_at')), name='batch_session_positive_duration',
            ),
        ]
        indexes = [models.Index(fields=['batch', 'starts_at'], name='batch_session_timetable_idx')]

    def __str__(self):
        return self.title

    def clean(self):
        if not self.batch_id or self.starts_at is None or self.ends_at is None:
            return
        if self.ends_at <= self.starts_at:
            raise ValidationError({'ends_at': 'End time must follow the start time.'})
        if self.join_url and (self.batch.mode != Batch.Mode.ONLINE or not self.join_url.lower().startswith('https://')):
            raise ValidationError({'join_url': 'Use an HTTPS meeting link for an online session.'})
        if self._state.adding and not self.batch.is_active:
            raise ValidationError({'batch': 'Choose an active batch.'})
        if self.cancelled:
            return
        conflicts = Q(batch_id=self.batch_id) | Q(batch__trainer_id=self.batch.trainer_id)
        if self.batch.classroom_id:
            conflicts |= Q(batch__classroom_id=self.batch.classroom_id)
        if type(self).objects.filter(
            conflicts, cancelled=False, starts_at__lt=self.ends_at, ends_at__gt=self.starts_at,
        ).exclude(pk=self.pk).exists():
            raise ValidationError({'starts_at': 'The batch, trainer, or classroom is booked for this time.'})


class AttendanceRecord(models.Model):
    class Status(models.TextChoices):
        PRESENT = 'present', 'Present'
        ABSENT = 'absent', 'Absent'
        LATE = 'late', 'Late'
        EXCUSED = 'excused', 'Excused'

    session = models.ForeignKey(Session, on_delete=models.PROTECT, related_name='attendance')
    membership = models.ForeignKey(BatchMembership, on_delete=models.PROTECT, related_name='attendance')
    status = models.CharField(max_length=7, choices=Status.choices)
    marked_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='batch_attendance_updates')
    marked_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['session', 'membership'], name='batch_attendance_once_per_session'),
        ]

    def __str__(self):
        return f'{self.session} / {self.membership}'

    def clean(self):
        if not self.session_id or not self.membership_id:
            return
        session = self.session
        if self.membership.batch_id != session.batch_id or not self.membership.covers(session.starts_at):
            raise ValidationError('The learner must belong to this batch when the session starts.')
        revoked_at = self.membership.enrollment.revoked_at
        if revoked_at and revoked_at <= session.starts_at:
            raise ValidationError('This enrollment was revoked before the session.')
        if session.cancelled or session.starts_at > timezone.now():
            raise ValidationError('Attendance is available only after an uncancelled session starts.')


class ClassNotification(models.Model):
    class Kind(models.TextChoices):
        SCHEDULED = 'scheduled', 'Class scheduled'
        CHANGED = 'changed', 'Class updated'
        CANCELLED = 'cancelled', 'Class cancelled'
        REMINDER = 'reminder', 'Class reminder'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='class_notifications')
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name='notifications')
    event_key = models.CharField(max_length=64)
    kind = models.CharField(max_length=12, choices=Kind.choices)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        constraints = [models.UniqueConstraint(fields=['user', 'session', 'event_key'], name='one_class_event_per_student')]
        indexes = [models.Index(fields=['user', '-created_at'], name='class_notification_inbox')]


class ClassNotificationPreference(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    email_enabled = models.BooleanField(default=False)


class ExpoDevice(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='class_push_devices')
    token = models.CharField(max_length=160, unique=True)


class ClassDelivery(models.Model):
    notification = models.ForeignKey(ClassNotification, on_delete=models.CASCADE, related_name='deliveries')
    target = models.CharField(max_length=35)
    device = models.ForeignKey(ExpoDevice, null=True, blank=True, on_delete=models.CASCADE)
    available_at = models.DateTimeField(default=timezone.now)
    attempts = models.PositiveSmallIntegerField(default=0)
    sent_at = models.DateTimeField(null=True, blank=True)
    stopped_at = models.DateTimeField(null=True, blank=True)
    ticket = models.CharField(max_length=100, blank=True)
    receipt_checked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['notification', 'target'], name='one_class_delivery_per_target')]
        indexes = [models.Index(fields=['available_at', 'id'], name='class_delivery_ready')]
