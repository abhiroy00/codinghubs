import logging
from datetime import timedelta

import requests
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from .live import active_audience
from .models import ClassDelivery, ClassNotification, ClassNotificationPreference, ExpoDevice, Session

logger = logging.getLogger(__name__)
EXPO_ENDPOINT = 'https://exp.host/--/api/v2/push'
MAX_ATTEMPTS = 5


@transaction.atomic
def notify_class(session, kind, event_key, now=None):
    now = now or timezone.now()
    if session.ends_at <= now or not session.batch.is_active:
        return
    audience = list(active_audience(session))
    if not audience:
        return
    ClassNotification.objects.bulk_create(
        [ClassNotification(user_id=user_id, session=session, kind=kind, event_key=event_key) for user_id in audience],
        ignore_conflicts=True,
    )
    if not (settings.CLASS_EMAIL_ENABLED or settings.CLASS_PUSH_ENABLED):
        return
    notifications = ClassNotification.objects.filter(session=session, event_key=event_key, user_id__in=audience)
    deliveries = []
    if settings.CLASS_EMAIL_ENABLED:
        email_users = set(ClassNotificationPreference.objects.filter(
            user_id__in=audience, email_enabled=True,
        ).exclude(user__email='').values_list('user_id', flat=True))
    else:
        email_users = set()
    devices = {}
    if settings.CLASS_PUSH_ENABLED:
        for device in ExpoDevice.objects.filter(user_id__in=audience):
            devices.setdefault(device.user_id, []).append(device)
    for notification in notifications:
        if notification.user_id in email_users:
            deliveries.append(ClassDelivery(notification=notification, target='email', available_at=now))
        deliveries.extend(
            ClassDelivery(notification=notification, device=device, target=f'push:{device.pk}', available_at=now)
            for device in devices.get(notification.user_id, ())
        )
    ClassDelivery.objects.bulk_create(deliveries, ignore_conflicts=True)


def queue_reminders(now=None):
    now = now or timezone.now()
    sessions = Session.objects.filter(
        cancelled=False, batch__is_active=True, starts_at__gt=now, starts_at__lte=now + timedelta(minutes=15),
    ).select_related('batch')
    for session in sessions:
        notify_class(session, ClassNotification.Kind.REMINDER, 'reminder:' + session.starts_at.isoformat(), now)


def _request_expo(action, payload):
    headers = {'Authorization': f'Bearer {settings.CLASS_EXPO_ACCESS_TOKEN}'} if settings.CLASS_EXPO_ACCESS_TOKEN else {}
    response = requests.post(f'{EXPO_ENDPOINT}/{action}', json=payload, headers=headers, timeout=10)
    response.raise_for_status()
    return response.json()['data']


@transaction.atomic
def _claim(now):
    candidates = ClassDelivery.objects.filter(
        available_at__lte=now, sent_at__isnull=True, stopped_at__isnull=True,
    )
    if not settings.CLASS_EMAIL_ENABLED:
        candidates = candidates.exclude(target='email')
    if not settings.CLASS_PUSH_ENABLED:
        candidates = candidates.filter(target='email')
    delivery = candidates.select_for_update(skip_locked=True).order_by('available_at', 'pk').first()
    if delivery:
        delivery.attempts += 1
        delivery.available_at = now + timedelta(minutes=5)
        delivery.save(update_fields=['attempts', 'available_at'])
    return delivery


def _stop(delivery, now):
    ClassDelivery.objects.filter(pk=delivery.pk).update(stopped_at=now)


def _send(delivery, now):
    notification = delivery.notification
    session = notification.session
    cancelled = notification.kind == ClassNotification.Kind.CANCELLED
    obsolete = session.ends_at <= now or not session.batch.is_active or cancelled != session.cancelled
    if notification.kind == ClassNotification.Kind.REMINDER:
        obsolete |= session.starts_at <= now or notification.event_key != 'reminder:' + session.starts_at.isoformat()
    if obsolete or not active_audience(session).filter(enrollment__user_id=notification.user_id).exists():
        _stop(delivery, now)
        return
    link = f"{settings.SITE_URL.rstrip('/')}/lms/classes"
    if delivery.device_id:
        device = ExpoDevice.objects.filter(pk=delivery.device_id, user_id=notification.user_id).first()
        if not device:
            _stop(delivery, now)
            return
        ticket = _request_expo('send', {
            'to': device.token, 'title': 'Coding Hub Learn',
            'body': f'{notification.get_kind_display()}. Open the app for details.',
            'data': {'screen': 'notifications'}, 'channelId': 'study-reminders',
        })
        if ticket['status'] != 'ok':
            if ticket.get('details', {}).get('error') == 'DeviceNotRegistered':
                ExpoDevice.objects.filter(pk=device.pk, user_id=notification.user_id).delete()
                return
            raise ValueError('Push ticket rejected.')
        ClassDelivery.objects.filter(pk=delivery.pk).update(ticket=ticket['id'], sent_at=now)
        return
    if not notification.user.email or not ClassNotificationPreference.objects.filter(
        user_id=notification.user_id, email_enabled=True,
    ).exists():
        _stop(delivery, now)
        return
    if not send_mail(
        notification.get_kind_display(),
        f'{notification.get_kind_display()} for {session.title}. Open your timetable for the latest details: {link}',
        None, [notification.user.email],
    ):
        raise ValueError('Email backend did not accept the message.')
    ClassDelivery.objects.filter(pk=delivery.pk).update(sent_at=now)


def dispatch(limit=50):
    if not (settings.CLASS_EMAIL_ENABLED or settings.CLASS_PUSH_ENABLED):
        return
    for _ in range(limit):
        now = timezone.now()
        delivery = _claim(now)
        if not delivery:
            break
        if delivery.attempts > MAX_ATTEMPTS:
            _stop(delivery, now)
            continue
        try:
            _send(delivery, now)
        except Exception:
            logger.warning('Class notification delivery failed (delivery %s, attempt %s).', delivery.pk, delivery.attempts)
            if delivery.attempts >= MAX_ATTEMPTS:
                _stop(delivery, now)


def check_push_receipts(now=None):
    if not settings.CLASS_PUSH_ENABLED:
        return
    now = now or timezone.now()
    due = ClassDelivery.objects.filter(
        receipt_checked_at__isnull=True, sent_at__lte=now - timedelta(minutes=15),
    ).exclude(ticket='')
    due.filter(sent_at__lt=now - timedelta(hours=24)).update(receipt_checked_at=now)
    deliveries = list(due.select_related('notification').order_by('sent_at')[:100])
    if not deliveries:
        return
    try:
        receipts = _request_expo('getReceipts', {'ids': [row.ticket for row in deliveries]})
    except (requests.RequestException, ValueError, KeyError):
        logger.warning('Class push receipts could not be checked.')
        return
    if not isinstance(receipts, dict):
        return
    for row in deliveries:
        if receipt := receipts.get(row.ticket):
            if receipt.get('details', {}).get('error') == 'DeviceNotRegistered':
                ExpoDevice.objects.filter(pk=row.device_id, user_id=row.notification.user_id).delete()
            ClassDelivery.objects.filter(pk=row.pk).update(receipt_checked_at=now)
