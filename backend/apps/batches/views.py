from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Exists, F, OuterRef, Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from apps.accounts.roles import is_educator
from apps.enrollments.access import eligible_enrollments
from apps.learning.views import PrivateLearningView
from .live import join_details
from .models import AttendanceRecord, Batch, BatchMembership, Session


def operator_can(user, *permissions):
    return user.is_staff and user.has_perms(permissions)


def student_memberships(user):
    eligible = eligible_enrollments().filter(user=user).values('pk')
    return BatchMembership.objects.filter(enrollment_id__in=eligible)


def manageable_batches(user, *permissions):
    if operator_can(user, *permissions):
        return Batch.objects.all()
    if is_educator(user):
        return Batch.objects.filter(trainer=user)
    return Batch.objects.none()


def during_session(starts_at):
    return Q(starts_at__lte=starts_at) & (Q(ends_at__isnull=True) | Q(ends_at__gt=starts_at))


def session_membership(user):
    return student_memberships(user).filter(during_session(OuterRef('starts_at')), batch_id=OuterRef('batch_id'))


def attendance_payload(record):
    if record is None:
        return None
    return {'status': record.status, 'marked_at': record.marked_at}


class BatchAPI(PrivateLearningView):
    permission_classes = (permissions.IsAuthenticated,)

    def page(self, request, rows):
        pagination = PageNumberPagination()
        pagination.page_size = 25
        return pagination, pagination.paginate_queryset(rows, request)


class BatchListView(BatchAPI):
    def get(self, request):
        managed = manageable_batches(request.user, 'batches.view_batch')
        memberships = student_memberships(request.user)
        batches = Batch.objects.annotate(
            manages=Exists(managed.filter(pk=OuterRef('pk'))),
            enrolled=Exists(memberships.filter(batch_id=OuterRef('pk'))),
        ).filter(Q(manages=True) | Q(enrolled=True)).select_related('course', 'trainer', 'classroom')
        if request.query_params.get('managed') == '1':
            batches = batches.filter(manages=True)
        if mode := request.query_params.get('mode'):
            if mode not in Batch.Mode.values:
                raise serializers.ValidationError({'mode': 'Choose online or offline.'})
            batches = batches.filter(mode=mode)
        pagination = PageNumberPagination()
        pagination.page_size = 25
        pagination.page_size_query_param = 'page_size'
        pagination.max_page_size = 100
        rows = pagination.paginate_queryset(batches, request)
        return pagination.get_paginated_response([
            {
                'id': batch.pk, 'name': batch.name, 'course_slug': batch.course.slug,
                'course_title': batch.course.name, 'mode': batch.mode, 'is_active': batch.is_active,
                'trainer': batch.trainer.get_full_name() or batch.trainer.get_username(),
                'classroom': {'name': batch.classroom.name, 'address': batch.classroom.address} if batch.classroom else None,
                'manages_batch': batch.manages,
            }
            for batch in rows
        ])


class TimetableView(BatchAPI):
    def get(self, request, batch_id):
        managed = manageable_batches(request.user, 'batches.view_batch', 'batches.view_session').filter(pk=batch_id).exists()
        memberships = student_memberships(request.user).filter(batch_id=batch_id)
        if not managed and not memberships.exists():
            raise Http404
        sessions = Session.objects.filter(batch_id=batch_id).select_related('batch')
        if not managed:
            sessions = sessions.filter(Exists(memberships.filter(during_session(OuterRef('starts_at')))))
        if request.query_params.get('upcoming') == '1':
            sessions = sessions.filter(cancelled=False, ends_at__gt=timezone.now())
        pagination, rows = self.page(request, sessions)
        records = AttendanceRecord.objects.filter(
            session_id__in=[session.pk for session in rows], membership_id__in=memberships.values('pk'),
        )
        own_attendance = {record.session_id: attendance_payload(record) for record in records}
        now = timezone.now()
        return pagination.get_paginated_response([
            {
                'id': session.pk, 'title': session.title, 'starts_at': session.starts_at, 'ends_at': session.ends_at,
                'cancelled': session.cancelled,
                **join_details(session, now, managed=managed),
                'attendance': own_attendance.get(session.pk),
            }
            for session in rows
        ])


def session_payload(session, now, *, managed=False, include_link=True):
    classroom = session.batch.classroom
    details = join_details(session, now, managed=managed)
    if not include_link:
        details['join_url'] = None
    return {
        'id': session.pk, 'title': session.title, 'starts_at': session.starts_at, 'ends_at': session.ends_at,
        'batch': session.batch.name, 'mode': session.batch.mode,
        'classroom': {'name': classroom.name, 'address': classroom.address} if classroom else None,
        **details,
    }


class ClassListView(BatchAPI):
    def get(self, request):
        now = timezone.now()
        params = request.query_params
        scope = params.get('scope', 'upcoming')
        if scope not in {'upcoming', 'past'}:
            raise serializers.ValidationError({'scope': 'Choose upcoming or past.'})

        sessions = Session.objects.filter(
            Exists(session_membership(request.user)), batch__is_active=True,
        ).select_related('batch__course', 'batch__trainer', 'batch__classroom')
        sessions = sessions.filter(ends_at__gt=now) if scope == 'upcoming' else sessions.filter(ends_at__lte=now)
        if params.get('next') == '1':
            if scope != 'upcoming':
                raise serializers.ValidationError({'next': 'The next-class view only supports upcoming sessions.'})
            sessions = sessions.filter(cancelled=False)

        start_value, end_value = params.get('from'), params.get('to')
        if bool(start_value) != bool(end_value):
            raise serializers.ValidationError({'date_range': 'Provide both from and to dates.'})
        if start_value and end_value:
            try:
                start_date = date.fromisoformat(start_value)
                end_date = date.fromisoformat(end_value)
            except ValueError as exc:
                raise serializers.ValidationError({'date_range': 'Use ISO dates in YYYY-MM-DD format.'}) from exc
            if end_date < start_date or (end_date - start_date).days > 92:
                raise serializers.ValidationError({'date_range': 'Choose a date range of up to 93 days.'})
            zone = ZoneInfo(settings.TIME_ZONE)
            start_at = timezone.make_aware(datetime.combine(start_date, time.min), zone)
            end_at = timezone.make_aware(datetime.combine(end_date + timedelta(days=1), time.min), zone)
            sessions = sessions.filter(starts_at__gte=start_at, starts_at__lt=end_at)

        course_id = params.get('course')
        batch_id = params.get('batch')
        for name, value in (('course', course_id), ('batch', batch_id)):
            if value and (not value.isdecimal() or int(value) < 1):
                raise serializers.ValidationError({name: 'Choose a valid option.'})
        if course_id:
            sessions = sessions.filter(batch__course_id=int(course_id))
        if batch_id:
            sessions = sessions.filter(batch_id=int(batch_id))
        if mode := params.get('mode'):
            if mode not in Batch.Mode.values:
                raise serializers.ValidationError({'mode': 'Choose online or offline.'})
            sessions = sessions.filter(batch__mode=mode)

        if scope == 'past':
            sessions = sessions.order_by('-starts_at', '-pk')
        else:
            sessions = sessions.order_by('starts_at', 'pk')
        paginator = PageNumberPagination()
        paginator.page_size = 25
        paginator.page_size_query_param = 'page_size'
        paginator.max_page_size = 100
        rows = paginator.paginate_queryset(sessions, request)
        own_attendance = AttendanceRecord.objects.filter(
            session_id__in=[row.pk for row in rows], membership__enrollment__user=request.user,
            membership__batch_id=F('session__batch_id'), membership__starts_at__lte=F('session__starts_at'),
        ).filter(Q(membership__ends_at__isnull=True) | Q(membership__ends_at__gt=F('session__starts_at')))
        attendance = {record.session_id: attendance_payload(record) for record in own_attendance}
        payload = []
        for row in rows:
            item = session_payload(row, now, include_link=False)
            item.update({
                'course_id': row.batch.course_id,
                'course_title': row.batch.course.name,
                'course_slug': row.batch.course.slug,
                'batch_id': row.batch_id,
                'instructor': row.batch.trainer.get_full_name() or row.batch.trainer.get_username(),
                'attendance': attendance.get(row.pk),
            })
            payload.append(item)
        return paginator.get_paginated_response(payload)


class SessionJoinView(BatchAPI):
    def get(self, request, session_id):
        managed = manageable_batches(request.user, 'batches.view_batch', 'batches.view_session')
        sessions = Session.objects.select_related('batch__classroom').annotate(
            manages=Exists(managed.filter(pk=OuterRef('batch_id'))), enrolled=Exists(session_membership(request.user)),
        ).filter(Q(manages=True) | Q(enrolled=True))
        session = get_object_or_404(sessions, pk=session_id)
        return Response(session_payload(session, timezone.now(), managed=session.manages))


class RosterView(BatchAPI):
    def get(self, request, session_id):
        batches = manageable_batches(request.user, 'batches.view_session', 'batches.view_attendancerecord')
        session = get_object_or_404(Session.objects.filter(batch__in=batches), pk=session_id)
        memberships = session.batch.memberships.filter(
            during_session(session.starts_at),
            Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=session.starts_at),
        ).select_related('enrollment__user')
        pagination, rows = self.page(request, memberships)
        records = session.attendance.filter(membership_id__in=[row.pk for row in rows])
        attendance = {record.membership_id: attendance_payload(record) for record in records}
        response = pagination.get_paginated_response([
            {
                'membership_id': row.pk,
                'student_name': row.enrollment.user.get_full_name() or row.enrollment.user.get_username(),
                'attendance': attendance.get(row.pk),
            }
            for row in rows
        ])
        totals = {
            row['status']: row['total']
            for row in session.attendance.filter(membership__in=memberships).values('status').annotate(total=Count('pk'))
        }
        response.data['attendance_totals'] = {
            **{state: totals.get(state, 0) for state in AttendanceRecord.Status.values},
            'unmarked': response.data['count'] - sum(totals.values()),
        }
        response.data['can_mark'] = (
            manageable_batches(request.user, 'batches.add_attendancerecord', 'batches.change_attendancerecord')
            .filter(pk=session.batch_id).exists() and not session.cancelled and session.starts_at <= timezone.now()
        )
        response.data['session_title'] = session.title
        return response


class AttendanceInput(serializers.Serializer):
    status = serializers.ChoiceField(choices=AttendanceRecord.Status.choices)


class AttendanceView(BatchAPI):
    @transaction.atomic
    def put(self, request, session_id, membership_id):
        managed = manageable_batches(request.user, 'batches.add_attendancerecord', 'batches.change_attendancerecord')
        session_batch = Session.objects.filter(pk=session_id).values('batch_id')
        batch = get_object_or_404(managed.select_for_update().filter(pk__in=session_batch))
        session = get_object_or_404(Session.objects.select_for_update(), batch=batch, pk=session_id)
        membership = get_object_or_404(BatchMembership.objects.select_for_update(), batch=batch, pk=membership_id)
        serializer = AttendanceInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = AttendanceRecord.objects.filter(session=session, membership=membership).first()
        created = record is None
        if created:
            record = AttendanceRecord(session=session, membership=membership)
        value = serializer.validated_data['status']
        if not created and record.status == value:
            return Response(attendance_payload(record))
        record.status = value
        record.marked_by = request.user
        try:
            record.full_clean()
        except ValidationError as error:
            detail = error.message_dict if hasattr(error, 'error_dict') else error.messages
            raise serializers.ValidationError(detail)
        record.save()
        LogEntry.objects.log_actions(
            user_id=request.user.pk, queryset=[record], action_flag=ADDITION if created else CHANGE,
            change_message=f'Set attendance to {value}.',
        )
        return Response(attendance_payload(record), status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
