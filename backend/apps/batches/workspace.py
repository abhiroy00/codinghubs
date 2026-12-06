from django.contrib.auth import get_user_model
from django.db.models import Count, Exists, F, OuterRef, Q
from django.utils import timezone
from rest_framework import permissions
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.response import Response
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.roles import EDUCATORS_GROUP, is_educator, workspace_roles
from apps.learning.assessments import ReviewDetailView, ReviewQueueView
from apps.learning.models import AssignmentSubmission
from .models import BatchMembership, Session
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
