from uuid import uuid4

from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Exists, F, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.response import Response
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.roles import EDUCATORS_GROUP, is_educator, workspace_roles
from apps.learning.assessments import ReviewDetailView, ReviewQueueView
from apps.learning.models import AssignmentSubmission
from apps.courses.models import Course
from apps.enrollments.access import eligible_enrollments
from apps.enrollments.models import Enrollment
from .models import Batch, BatchMembership, ClassNotification, Classroom, Session
from .notifications import notify_class
from .views import BatchAPI, during_session, manageable_batches, operator_can


class EducatorTokenSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        if not is_educator(user):
            raise AuthenticationFailed('Invalid educator credentials.')
        return super().get_token(user)


class EducatorLoginView(TokenObtainPairView):
    serializer_class = EducatorTokenSerializer


class WorkspaceView(BatchAPI):
    def get(self, request):
        user = request.user
        roles = workspace_roles(user)
        if not roles:
            raise PermissionDenied
        return Response({
            'id': user.pk,
            'name': user.get_full_name() or user.get_username(),
            'email': user.email,
            'roles': roles,
            'staff': user.is_staff,
            'educator': 'instructor' in roles,
            'can_view_educators': operator_can(user, 'accounts.view_user'),
        })


class BatchOverviewView(BatchAPI):
    def get(self, request):
        batches = manageable_batches(request.user, 'batches.view_batch')
        totals = batches.aggregate(
            online=Count('pk', filter=Q(mode='online', is_active=True)),
            offline=Count('pk', filter=Q(mode='offline', is_active=True)),
        )
        schedules = manageable_batches(request.user, 'batches.view_batch', 'batches.view_session')
        totals['upcoming'] = Session.objects.filter(
            batch__in=schedules.filter(is_active=True), starts_at__gte=timezone.now(), cancelled=False,
        ).count()
        return Response(totals)


def _require_operator(user, permission):
    if not operator_can(user, permission):
        raise PermissionDenied


def _validation_error(error):
    detail = error.message_dict if hasattr(error, 'error_dict') else error.messages
    raise serializers.ValidationError(detail)


def _page_payload(view, request, queryset, serializer):
    pagination, rows = view.page(request, queryset)
    return pagination.get_paginated_response(serializer(rows, many=True).data)


class BatchInput(serializers.ModelSerializer):
    course_title = serializers.CharField(source='course.name', read_only=True)
    trainer_name = serializers.SerializerMethodField()
    classroom_name = serializers.CharField(source='classroom.name', read_only=True, allow_null=True)

    class Meta:
        model = Batch
        fields = ('id', 'name', 'course', 'course_title', 'mode', 'classroom', 'classroom_name', 'trainer', 'trainer_name', 'is_active')

    def get_trainer_name(self, instance):
        return instance.trainer.get_full_name() or instance.trainer.get_username()

    def validate(self, attrs):
        instance = self.instance or Batch()
        original_trainer_id = instance.trainer_id
        original_classroom_id = instance.classroom_id
        for key, value in attrs.items():
            setattr(instance, key, value)
        trainer_changed = 'trainer' in attrs and attrs['trainer'].pk != original_trainer_id
        classroom_changed = 'classroom' in attrs and (attrs['classroom'].pk if attrs['classroom'] else None) != original_classroom_id
        if self.instance and (trainer_changed or classroom_changed):
            trainer_ids = {instance.trainer_id}
            room_ids = {instance.classroom_id} if instance.classroom_id else set()
            if original_trainer_id:
                trainer_ids.add(original_trainer_id)
            if original_classroom_id:
                room_ids.add(original_classroom_id)
            list(get_user_model().objects.filter(pk__in=trainer_ids).order_by('pk').select_for_update())
            list(Classroom.objects.filter(pk__in=room_ids).order_by('pk').select_for_update())
        try:
            instance.full_clean()
        except ValidationError as error:
            _validation_error(error)
        if self.instance and (trainer_changed or classroom_changed):
            sessions = self.instance.sessions.filter(cancelled=False)
            conflicts = Q(batch__trainer_id=instance.trainer_id)
            if instance.classroom_id:
                conflicts |= Q(batch__classroom_id=instance.classroom_id)
            occupied = Session.objects.filter(
                conflicts, cancelled=False,
                starts_at__lt=OuterRef('ends_at'), ends_at__gt=OuterRef('starts_at'),
            ).exclude(batch_id=instance.pk)
            if sessions.filter(Exists(occupied)).exists():
                raise serializers.ValidationError('The proposed educator or classroom conflicts with a scheduled class.')
        return attrs


class ClassroomInput(serializers.ModelSerializer):
    class Meta:
        model = Classroom
        fields = ('id', 'name', 'address', 'is_active')


class AllocationInput(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField(read_only=True)
    username = serializers.CharField(source='enrollment.user.username', read_only=True)
    course_title = serializers.CharField(source='enrollment.course.name', read_only=True)
    batch_name = serializers.CharField(source='batch.name', read_only=True)

    class Meta:
        model = BatchMembership
        fields = ('id', 'batch', 'batch_name', 'enrollment', 'student_name', 'username', 'course_title', 'starts_at', 'ends_at')

    def get_student_name(self, instance):
        user = instance.enrollment.user
        return user.get_full_name() or user.get_username()

    def validate(self, attrs):
        instance = self.instance or BatchMembership()
        original = {field: getattr(instance, field) for field in ('batch_id', 'enrollment_id', 'starts_at')} if self.instance else {}
        for key, value in attrs.items():
            setattr(instance, key, value)
        if self.instance:
            immutable = {'batch': 'batch_id', 'enrollment': 'enrollment_id', 'starts_at': 'starts_at'}
            for key, field in immutable.items():
                if key in attrs and getattr(instance, field) != original[field]:
                    raise serializers.ValidationError({key: 'Batch, student, and allocation start are fixed after allocation. Edit the end date instead.'})
        if instance.batch_id and instance.enrollment_id:
            instance.batch = Batch.objects.select_for_update().get(pk=instance.batch_id)
            instance.enrollment = Enrollment.objects.select_for_update().get(pk=instance.enrollment_id)
        try:
            instance.full_clean()
        except ValidationError as error:
            _validation_error(error)
        return attrs


class SessionInput(serializers.ModelSerializer):
    batch_name = serializers.CharField(source='batch.name', read_only=True)
    mode = serializers.CharField(source='batch.mode', read_only=True)

    class Meta:
        model = Session
        fields = ('id', 'batch', 'batch_name', 'mode', 'title', 'starts_at', 'ends_at', 'join_url', 'cancelled')

    def validate(self, attrs):
        instance = self.instance or Session()
        old_batch_id = instance.batch_id
        original = {field: getattr(instance, field) for field in ('starts_at', 'ends_at', 'cancelled')} if self.instance else {}
        for key, value in attrs.items():
            setattr(instance, key, value)
        if instance.batch_id:
            # Keep the row lock on Batch alone: classroom is nullable, and
            # PostgreSQL cannot apply FOR UPDATE to the nullable side of a join.
            batch = Batch.objects.select_for_update().get(pk=instance.batch_id)
            trainer_ids = [batch.trainer_id]
            classroom_ids = [batch.classroom_id] if batch.classroom_id else []
            list(get_user_model().objects.filter(pk__in=trainer_ids).order_by('pk').select_for_update())
            list(Classroom.objects.filter(pk__in=classroom_ids).order_by('pk').select_for_update())
            instance.batch = batch
        try:
            instance.full_clean()
        except ValidationError as error:
            _validation_error(error)
        if self.instance and self.instance.attendance.exists():
            protected = {'starts_at', 'ends_at', 'cancelled'}
            if any(key in attrs and attrs[key] != original[key] for key in protected):
                raise serializers.ValidationError('Session time and cancellation are locked after attendance is recorded.')
        if old_batch_id and 'batch' in attrs and attrs['batch'].pk != old_batch_id:
            raise serializers.ValidationError({'batch': 'A session cannot be moved after it has been created.'})
        return attrs


class ManagementOptionsView(BatchAPI):
    """Real, permission-scoped form choices for the existing staff batch workspace."""
    def get(self, request):
        course_rows = []
        if operator_can(request.user, 'courses.view_course'):
            course_rows = list(Course.objects.filter(is_active=True).order_by('name').values('id', 'name'))
        educator_rows = []
        can_assign_trainer = any(operator_can(request.user, permission) for permission in (
            'batches.add_batch', 'batches.change_batch', 'batches.view_batch',
        ))
        if can_assign_trainer:
            educator_rows = list(get_user_model().objects.filter(
                groups__name=EDUCATORS_GROUP, is_active=True,
            ).order_by('username').values('id', 'username', 'first_name', 'last_name'))
        classroom_rows = []
        if operator_can(request.user, 'batches.view_classroom'):
            classroom_rows = list(Classroom.objects.order_by('name').values('id', 'name', 'address', 'is_active'))
        enrollments = []
        course_id = request.query_params.get('course')
        if operator_can(request.user, 'enrollments.view_enrollment') and course_id and course_id.isdecimal():
            enrollments = list(eligible_enrollments().filter(course_id=int(course_id), user__is_active=True)
                .select_related('user', 'course').order_by('user__username').values(
                    'id', 'user__username', 'user__first_name', 'user__last_name', 'course__name',
                ))
        return Response({
            'courses': course_rows,
            'educators': [{'id': row['id'], 'username': row['username'], 'name': f"{row['first_name']} {row['last_name']}".strip() or row['username']} for row in educator_rows],
            'classrooms': classroom_rows,
            'eligible_enrollments': [{
                'id': row['id'], 'username': row['user__username'],
                'student_name': f"{row['user__first_name']} {row['user__last_name']}".strip() or row['user__username'],
                'course_title': row['course__name'],
            } for row in enrollments],
        })


class BatchManagementView(BatchAPI):
    def get(self, request):
        _require_operator(request.user, 'batches.view_batch')
        return _page_payload(self, request, Batch.objects.select_related('course', 'trainer', 'classroom'), BatchInput)

    @transaction.atomic
    def post(self, request):
        _require_operator(request.user, 'batches.add_batch')
        serializer = BatchInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        batch = serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[batch], action_flag=ADDITION, change_message='Created from batch workspace.')
        return Response(BatchInput(batch).data, status=status.HTTP_201_CREATED)


class BatchManagementDetailView(BatchAPI):
    def get_object(self, request, pk, permission):
        _require_operator(request.user, permission)
        return get_object_or_404(Batch.objects.select_related('course', 'trainer', 'classroom'), pk=pk)

    def get(self, request, pk):
        return Response(BatchInput(self.get_object(request, pk, 'batches.view_batch')).data)

    @transaction.atomic
    def patch(self, request, pk):
        batch = self.get_object(request, pk, 'batches.change_batch')
        serializer = BatchInput(batch, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[batch], action_flag=CHANGE, change_message='Updated from batch workspace.')
        return Response(BatchInput(batch).data)


class ClassroomManagementView(BatchAPI):
    def get(self, request):
        _require_operator(request.user, 'batches.view_classroom')
        return _page_payload(self, request, Classroom.objects.order_by('name'), ClassroomInput)

    @transaction.atomic
    def post(self, request):
        _require_operator(request.user, 'batches.add_classroom')
        serializer = ClassroomInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        room = serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[room], action_flag=ADDITION, change_message='Created from batch workspace.')
        return Response(ClassroomInput(room).data, status=status.HTTP_201_CREATED)


class ClassroomManagementDetailView(BatchAPI):
    def get_object(self, request, pk, permission):
        _require_operator(request.user, permission)
        return get_object_or_404(Classroom, pk=pk)

    def get(self, request, pk):
        return Response(ClassroomInput(self.get_object(request, pk, 'batches.view_classroom')).data)

    @transaction.atomic
    def patch(self, request, pk):
        room = self.get_object(request, pk, 'batches.change_classroom')
        serializer = ClassroomInput(room, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get('is_active') is False and Batch.objects.filter(classroom=room, is_active=True).exists():
            raise serializers.ValidationError({'is_active': 'Archive or move active batches using this classroom first.'})
        serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[room], action_flag=CHANGE, change_message='Updated from batch workspace.')
        return Response(ClassroomInput(room).data)


class AllocationManagementView(BatchAPI):
    def get(self, request):
        _require_operator(request.user, 'batches.view_batchmembership')
        allocations = BatchMembership.objects.select_related('batch', 'enrollment__user', 'enrollment__course')
        if batch_id := request.query_params.get('batch'):
            if batch_id.isdecimal():
                allocations = allocations.filter(batch_id=int(batch_id))
        return _page_payload(self, request, allocations, AllocationInput)

    @transaction.atomic
    def post(self, request):
        _require_operator(request.user, 'batches.add_batchmembership')
        serializer = AllocationInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        allocation = serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[allocation], action_flag=ADDITION, change_message='Allocated from batch workspace.')
        now = timezone.now()
        sessions = Session.objects.filter(batch=allocation.batch, cancelled=False, starts_at__gte=max(now, allocation.starts_at), ends_at__gt=now)
        if allocation.ends_at:
            sessions = sessions.filter(starts_at__lt=allocation.ends_at)
        for session in sessions.select_related('batch'):
            notify_class(session, ClassNotification.Kind.SCHEDULED, 'scheduled', now)
        return Response(AllocationInput(allocation).data, status=status.HTTP_201_CREATED)


class AllocationManagementDetailView(BatchAPI):
    def get_object(self, request, pk, permission):
        _require_operator(request.user, permission)
        return get_object_or_404(BatchMembership.objects.select_related('batch', 'enrollment__user', 'enrollment__course'), pk=pk)

    def get(self, request, pk):
        return Response(AllocationInput(self.get_object(request, pk, 'batches.view_batchmembership')).data)

    @transaction.atomic
    def patch(self, request, pk):
        allocation = self.get_object(request, pk, 'batches.change_batchmembership')
        serializer = AllocationInput(allocation, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[allocation], action_flag=CHANGE, change_message='Updated from batch workspace.')
        if 'ends_at' in serializer.validated_data:
            now = timezone.now()
            sessions = Session.objects.filter(batch=allocation.batch, cancelled=False, starts_at__gte=max(now, allocation.starts_at), ends_at__gt=now)
            if allocation.ends_at:
                sessions = sessions.filter(starts_at__lt=allocation.ends_at)
            for session in sessions.select_related('batch'):
                notify_class(session, ClassNotification.Kind.SCHEDULED, 'scheduled', now)
        return Response(AllocationInput(allocation).data)


class SessionManagementView(BatchAPI):
    def get(self, request):
        _require_operator(request.user, 'batches.view_session')
        sessions = Session.objects.select_related('batch').order_by('starts_at', 'pk')
        if batch_id := request.query_params.get('batch'):
            if batch_id.isdecimal():
                sessions = sessions.filter(batch_id=int(batch_id))
        return _page_payload(self, request, sessions, SessionInput)

    @transaction.atomic
    def post(self, request):
        _require_operator(request.user, 'batches.add_session')
        serializer = SessionInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[session], action_flag=ADDITION, change_message='Scheduled from batch workspace.')
        if not session.cancelled:
            notify_class(session, ClassNotification.Kind.SCHEDULED, 'scheduled')
        return Response(SessionInput(session).data, status=status.HTTP_201_CREATED)


class SessionManagementDetailView(BatchAPI):
    def get_object(self, request, pk, permission):
        _require_operator(request.user, permission)
        return get_object_or_404(Session.objects.select_related('batch'), pk=pk)

    def get(self, request, pk):
        return Response(SessionInput(self.get_object(request, pk, 'batches.view_session')).data)

    @transaction.atomic
    def patch(self, request, pk):
        session = self.get_object(request, pk, 'batches.change_session')
        serializer = SessionInput(session, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        changed = set(serializer.validated_data).intersection({'title', 'starts_at', 'ends_at', 'join_url', 'cancelled'})
        serializer.save()
        LogEntry.objects.log_actions(user_id=request.user.pk, queryset=[session], action_flag=CHANGE, change_message='Updated from batch workspace.')
        if changed:
            kind = ClassNotification.Kind.CANCELLED if session.cancelled else ClassNotification.Kind.CHANGED
            notify_class(session, kind, uuid4().hex)
        return Response(SessionInput(session).data)


class EducatorDirectoryView(BatchAPI):
    def get(self, request):
        if not operator_can(request.user, 'accounts.view_user'):
            raise PermissionDenied
        educators = get_user_model().objects.filter(groups__name=EDUCATORS_GROUP).order_by('username', 'pk')
        pagination, rows = self.page(request, educators)
        return pagination.get_paginated_response([
            {'id': user.pk, 'username': user.get_username(), 'name': user.get_full_name(),
             'email': user.email, 'is_active': user.is_active}
            for user in rows
        ])


class EducatorReviewPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_educator(request.user)


class EducatorSubmissions:
    permission_classes = (EducatorReviewPermission,)

    def submissions(self, request):
        memberships = BatchMembership.objects.filter(
            during_session(OuterRef('submitted_at')),
            Q(enrollment__revoked_at__isnull=True) | Q(enrollment__revoked_at__gt=OuterRef('submitted_at')),
            batch__trainer=request.user,
            batch__course_id=F('enrollment__course_id'),
            enrollment__user_id=OuterRef('user_id'),
            enrollment__course_id=OuterRef('concept__chapter__module__course__commerce_course_id'),
        )
        return AssignmentSubmission.objects.filter(Exists(memberships))


class EducatorReviewQueueView(EducatorSubmissions, ReviewQueueView):
    pass


class EducatorReviewDetailView(EducatorSubmissions, ReviewDetailView):
    def can_grade(self, request, submission):
        return request.user.pk != submission.user_id
