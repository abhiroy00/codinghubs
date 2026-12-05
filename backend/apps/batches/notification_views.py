from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response

from .models import ClassNotification, ClassNotificationPreference, ExpoDevice
from .views import BatchAPI


class InboxView(BatchAPI):
    def get(self, request):
        notifications = ClassNotification.objects.filter(user=request.user).select_related('session')
        pagination, rows = self.page(request, notifications)
        response = pagination.get_paginated_response([
            {
                'id': row.pk, 'kind': row.kind, 'label': row.get_kind_display(), 'title': row.session.title,
                'session_id': row.session_id, 'starts_at': row.session.starts_at, 'created_at': row.created_at,
                'read_at': row.read_at,
            }
            for row in rows
        ])
        response.data['unread_count'] = notifications.filter(read_at__isnull=True).count()
        return response


class MarkNotificationReadView(BatchAPI):
    def post(self, request, notification_id):
        rows = ClassNotification.objects.filter(user=request.user, pk=notification_id)
        get_object_or_404(rows)
        rows.filter(read_at__isnull=True).update(read_at=timezone.now())
        return Response(status=204)


class PreferencesInput(serializers.Serializer):
    email_enabled = serializers.BooleanField()


class NotificationSettingsView(BatchAPI):
    def get(self, request):
        return Response({
            'email_enabled': ClassNotificationPreference.objects.filter(user=request.user, email_enabled=True).exists(),
            'email_available': settings.CLASS_EMAIL_ENABLED and bool(request.user.email),
            'push_available': settings.CLASS_PUSH_ENABLED,
        })

    def patch(self, request):
        data = PreferencesInput(data=request.data)
        data.is_valid(raise_exception=True)
        enabled = data.validated_data['email_enabled']
        if enabled and (not settings.CLASS_EMAIL_ENABLED or not request.user.email):
            raise serializers.ValidationError({'email_enabled': 'Email notifications are unavailable for this account.'})
        ClassNotificationPreference.objects.update_or_create(user=request.user, defaults={'email_enabled': enabled})
        return self.get(request)


class DeviceInput(serializers.Serializer):
    token = serializers.RegexField(r'\A(?:ExpoPushToken|ExponentPushToken)\[[a-zA-Z0-9_-]+\]\Z', max_length=160)


class NotificationDeviceView(BatchAPI):
    def post(self, request):
        if not settings.CLASS_PUSH_ENABLED:
            return Response({'detail': 'Push notifications are currently unavailable.'}, status=503)
        data = DeviceInput(data=request.data)
        data.is_valid(raise_exception=True)
        ExpoDevice.objects.update_or_create(token=data.validated_data['token'], defaults={'user': request.user})
        return Response(status=204)

    def delete(self, request):
        data = DeviceInput(data=request.data)
        data.is_valid(raise_exception=True)
        ExpoDevice.objects.filter(user=request.user, token=data.validated_data['token']).delete()
        return Response(status=204)
