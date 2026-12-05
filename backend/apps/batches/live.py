from datetime import timedelta
from urllib.parse import urlsplit

from django.db.models import Q

from apps.enrollments.access import eligible_enrollments
from .models import Batch, BatchMembership

JOIN_WINDOW = timedelta(minutes=15)


def active_audience(session):
    memberships = BatchMembership.objects.filter(
        Q(ends_at__isnull=True) | Q(ends_at__gt=session.starts_at),
        batch_id=session.batch_id, starts_at__lte=session.starts_at,
        enrollment_id__in=eligible_enrollments().filter(user__is_active=True).values('pk'),
    )
    return memberships.order_by().values_list('enrollment__user_id', flat=True).distinct()


def meeting_provider(url):
    try:
        parsed = urlsplit(url)
        host = parsed.hostname or ''
        if parsed.scheme != 'https' or not host or parsed.username is not None:
            return None
    except ValueError:
        return None
    if host == 'meet.google.com':
        return 'Google Meet'
    if host == 'zoom.us' or host.endswith(('.zoom.us', '.zoomgov.com')) or host == 'zoomgov.com':
        return 'Zoom'
    if host in ('teams.microsoft.com', 'teams.live.com'):
        return 'Microsoft Teams'
    if host == 'meet.jit.si':
        return 'Jitsi Meet'
    return 'External meeting'


def join_details(session, now, *, managed=False):
    provider = meeting_provider(session.join_url)
    opens = session.starts_at - JOIN_WINDOW
    if session.cancelled or not session.batch.is_active:
        state = 'cancelled'
    elif session.batch.mode == Batch.Mode.OFFLINE:
        state = 'in_person'
    elif not provider:
        state = 'no_link'
    elif not managed and now >= session.ends_at:
        state = 'ended'
    elif not managed and now < opens:
        state = 'upcoming'
    else:
        state = 'available'
    return {'join_state': state, 'provider': provider, 'join_opens_at': opens,
            'join_url': session.join_url if state == 'available' else None}
