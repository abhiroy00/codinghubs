from django import forms
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone
from uuid import uuid4

from apps.enrollments.models import Enrollment
from .models import AttendanceRecord, Batch, BatchMembership, ClassNotification, Classroom, Session
from .notifications import notify_class


def lock_schedule_resources(trainers, classrooms):
    list(get_user_model().objects.filter(pk__in=trainers).order_by('pk').select_for_update())
    list(Classroom.objects.filter(pk__in=classrooms).order_by('pk').select_for_update())


class BatchForm(forms.ModelForm):
    def clean(self):
        data = super().clean()
        trainer = data.get('trainer')
        classroom = data.get('classroom')
        if self.instance.pk and trainer:
            original = Batch.objects.select_for_update().get(pk=self.instance.pk)
            classroom_id = classroom.pk if classroom else None
            lock_schedule_resources({original.trainer_id, trainer.pk}, {original.classroom_id, classroom_id})
            if trainer.pk != original.trainer_id or classroom_id != original.classroom_id:
                resource = Q(batch__trainer=trainer)
                if classroom:
                    resource |= Q(batch__classroom=classroom)
                conflicts = Session.objects.filter(
                    resource, cancelled=False, starts_at__lt=OuterRef('ends_at'), ends_at__gt=OuterRef('starts_at'),
                ).exclude(batch_id=original.pk)
                if original.sessions.filter(cancelled=False).filter(Exists(conflicts)).exists():
                    raise forms.ValidationError('The proposed trainer or classroom conflicts with an existing session.')
        return data


class SessionForm(forms.ModelForm):
    def clean(self):
        data = super().clean()
        batch_id = self.instance.batch_id if self.instance.pk else getattr(data.get('batch'), 'pk', None)
        if batch_id:
            batch = Batch.objects.select_for_update().get(pk=batch_id)
            lock_schedule_resources({batch.trainer_id}, {batch.classroom_id})
            data['batch'] = batch
            self.instance.batch = batch
        if self.instance.pk:
            original = Session.objects.select_for_update().get(pk=self.instance.pk)
            if original.attendance.exists() and any(
                field in data and data[field] != getattr(original, field)
                for field in ('starts_at', 'ends_at', 'cancelled')
            ):
                raise forms.ValidationError('Session time and cancellation are locked after attendance is recorded.')
        return data


class MembershipForm(forms.ModelForm):
    def clean(self):
        data = super().clean()
        enrollment_id = self.instance.enrollment_id if self.instance.pk else getattr(data.get('enrollment'), 'pk', None)
        if enrollment_id:
            Enrollment.objects.select_for_update().get(pk=enrollment_id)
        if self.instance.pk:
            BatchMembership.objects.select_for_update().get(pk=self.instance.pk)
        return data


class AttendanceForm(forms.ModelForm):
    def clean(self):
        data = super().clean()
        session_id = self.instance.session_id if self.instance.pk else getattr(data.get('session'), 'pk', None)
        membership_id = self.instance.membership_id if self.instance.pk else getattr(data.get('membership'), 'pk', None)
        if session_id:
            data['session'] = Session.objects.select_for_update().get(pk=session_id)
            self.instance.session = data['session']
        if membership_id:
            data['membership'] = BatchMembership.objects.select_for_update().get(pk=membership_id)
            self.instance.membership = data['membership']
        return data


@admin.register(Classroom)
class ClassroomAdmin(admin.ModelAdmin):
    list_display = ('name', 'address', 'is_active')
    search_fields = ('name', 'address')


@admin.register(Batch)
class BatchAdmin(admin.ModelAdmin):
    form = BatchForm
    list_display = ('name', 'course', 'mode', 'trainer', 'classroom', 'organization', 'is_active')
    list_filter = ('mode', 'is_active', 'course', 'organization')
    search_fields = ('name', 'course__name', 'trainer__username')

    def get_readonly_fields(self, request, obj=None):
        return ('course', 'mode') if obj else ()


@admin.register(BatchMembership)
class BatchMembershipAdmin(admin.ModelAdmin):
    form = MembershipForm
    list_display = ('batch', 'enrollment', 'starts_at', 'ends_at')
    list_filter = ('batch',)
    search_fields = ('enrollment__user__username', 'batch__name')

    def get_readonly_fields(self, request, obj=None):
        return ('batch', 'enrollment', 'starts_at') if obj else ()

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if change and 'ends_at' not in form.changed_data:
            return
        now = timezone.now()
        sessions = Session.objects.filter(
            batch_id=obj.batch_id, cancelled=False, starts_at__gte=max(now, obj.starts_at), ends_at__gt=now,
        )
        if obj.ends_at:
            sessions = sessions.filter(starts_at__lt=obj.ends_at)
        for session in sessions.select_related('batch'):
            notify_class(session, ClassNotification.Kind.SCHEDULED, 'scheduled', now)


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    form = SessionForm
    list_display = ('title', 'batch', 'starts_at', 'ends_at', 'cancelled')
    list_filter = ('batch', 'cancelled')
    search_fields = ('title', 'batch__name')

    def get_readonly_fields(self, request, obj=None):
        return ('batch',) if obj else ()

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change and not obj.cancelled:
            notify_class(obj, ClassNotification.Kind.SCHEDULED, 'scheduled')
        elif change and {'starts_at', 'ends_at', 'title', 'join_url', 'cancelled'}.intersection(form.changed_data):
            kind = ClassNotification.Kind.CANCELLED if obj.cancelled else ClassNotification.Kind.CHANGED
            notify_class(obj, kind, uuid4().hex)


@admin.register(AttendanceRecord)
class AttendanceAdmin(admin.ModelAdmin):
    form = AttendanceForm
    list_display = ('session', 'membership', 'status', 'marked_by', 'marked_at')
    list_filter = ('status', 'session__batch')
    search_fields = ('membership__enrollment__user__username', 'session__title')

    def get_readonly_fields(self, request, obj=None):
        fields = ('marked_by', 'marked_at')
        return (*fields, 'session', 'membership') if obj else fields

    def save_model(self, request, obj, form, change):
        obj.marked_by = request.user
        super().save_model(request, obj, form, change)
