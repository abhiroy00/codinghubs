from django.contrib import admin
from django.db import transaction
from django.utils import timezone

from .models import Enrollment


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ('user', 'course', 'order', 'granted_by', 'revoked_at', 'enrolled_at')
    list_filter = ('course',)
    search_fields = ('user__username', 'user__email', 'course__name')
    readonly_fields = ('granted_by', 'revoked_at')
    actions = ('grant_manual_access', 'revoke_access')

    def get_readonly_fields(self, request, obj=None):
        return (*self.readonly_fields, 'user', 'course', 'order') if obj else self.readonly_fields

    @admin.action(description='Grant LMS access to selected orderless enrollments', permissions=['change'])
    @transaction.atomic
    def grant_manual_access(self, request, queryset):
        for enrollment in queryset.filter(order__isnull=True).select_related(None).select_for_update():
            enrollment.granted_by = request.user
            enrollment.revoked_at = None
            enrollment.save(update_fields=['granted_by', 'revoked_at'])
            self.log_change(request, enrollment, 'Granted manual LMS access.')

    @admin.action(description='Revoke LMS access for selected enrollments', permissions=['change'])
    @transaction.atomic
    def revoke_access(self, request, queryset):
        for enrollment in queryset.filter(revoked_at__isnull=True).select_related(None).select_for_update():
            enrollment.revoked_at = timezone.now()
            enrollment.save(update_fields=['revoked_at'])
            self.log_change(request, enrollment, 'Revoked LMS access.')
