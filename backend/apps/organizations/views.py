from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import AuditLog
from apps.accounts.roles import workspace_roles
from .models import Organization, OrganizationMember
from .services import CsvError, apply_import, is_platform_admin, plan_import, public_plan, read_rows, visible_organizations


class CanUseOrganizations(permissions.BasePermission):
    """Coding Hub admins and organization admins. Each view scopes records further."""

    def has_permission(self, request, view):
        roles = workspace_roles(request.user)
        return 'admin' in roles or 'organization_admin' in roles


class Page(PageNumberPagination):
    page_size = 25


class ImportThrottle(UserRateThrottle):
    scope = 'organization_import'
    rate = '30/hour'


class OrganizationSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(max_length=80, required=False)
    member_count = serializers.IntegerField(read_only=True)
    admin_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Organization
        fields = ('id', 'name', 'slug', 'kind', 'city', 'contact_email', 'is_active', 'member_count', 'admin_count', 'created_at')
        read_only_fields = ('id', 'created_at')

    def validate(self, data):
        if not self.instance and not data.get('slug'):
            data['slug'] = slugify(data.get('name', ''))[:80]
        if 'slug' in data and Organization.objects.exclude(pk=getattr(self.instance, 'pk', None)).filter(slug=data['slug']).exists():
            raise serializers.ValidationError({'slug': 'Another organization uses this short name.'})
        return data


def counted(queryset):
    return queryset.annotate(member_count=Count('members', distinct=True),
                             admin_count=Count('members', filter=Q(members__role='admin'), distinct=True))


def changes(serializer):
    return {field: str(value) for field, value in serializer.validated_data.items()}


class OrganizationListView(generics.ListCreateAPIView):
    permission_classes = [CanUseOrganizations]
    serializer_class = OrganizationSerializer
    pagination_class = Page

    def get_queryset(self):
        queryset = counted(visible_organizations(self.request.user))
        if q := self.request.query_params.get('q', '').strip():
            queryset = queryset.filter(Q(name__icontains=q) | Q(city__icontains=q) | Q(slug__icontains=q))
        return queryset.order_by('name', 'pk')

    def perform_create(self, serializer):
        if not is_platform_admin(self.request.user):
            raise PermissionDenied('Only Coding Hub admins can add organizations.')
        organization = serializer.save()
        AuditLog.record(self.request.user, 'organization.created', organization, changes(serializer))
        serializer.instance = counted(Organization.objects.filter(pk=organization.pk)).get()


class OrganizationDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [CanUseOrganizations]
    serializer_class = OrganizationSerializer
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):
        return counted(visible_organizations(self.request.user))

    def perform_update(self, serializer):
        if not is_platform_admin(self.request.user):
            raise PermissionDenied('Only Coding Hub admins can change organization details.')
        serializer.save()
        AuditLog.record(self.request.user, 'organization.updated', serializer.instance, changes(serializer))


class MemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username')
    email = serializers.CharField(source='user.email')
    name = serializers.SerializerMethodField()
    added_by = serializers.CharField(source='added_by.username', default='', allow_null=True)

    class Meta:
        model = OrganizationMember
        fields = ('id', 'username', 'email', 'name', 'role', 'added_by', 'created_at')

    def get_name(self, member):
        return member.user.get_full_name()


class AddMemberInput(serializers.Serializer):
    identifier = serializers.CharField(max_length=254)
    role = serializers.ChoiceField(choices=OrganizationMember.Role.choices, default=OrganizationMember.Role.LEARNER)


def scoped_organization(request, pk):
    return get_object_or_404(visible_organizations(request.user), pk=pk)


class MemberListView(APIView):
    permission_classes = [CanUseOrganizations]

    def get(self, request, pk):
        organization = scoped_organization(request, pk)
        members = organization.members.select_related('user', 'added_by').order_by('user__username')
        if q := request.query_params.get('q', '').strip():
            members = members.filter(Q(user__username__icontains=q) | Q(user__email__icontains=q)
                                     | Q(user__first_name__icontains=q) | Q(user__last_name__icontains=q))
        if (role := request.query_params.get('role')) in OrganizationMember.Role.values:
            members = members.filter(role=role)
        pagination = Page()
        page = pagination.paginate_queryset(members, request, view=self)
        return pagination.get_paginated_response(MemberSerializer(page, many=True).data)

    def post(self, request, pk):
        organization = scoped_organization(request, pk)
        data = AddMemberInput(data=request.data)
        data.is_valid(raise_exception=True)
        role, identifier = data.validated_data['role'], data.validated_data['identifier'].strip()
        if role == OrganizationMember.Role.ADMIN and not is_platform_admin(request.user):
            raise PermissionDenied('Only Coding Hub admins can add organization admins.')
        users = get_user_model().objects.filter(**({'email__iexact': identifier} if '@' in identifier else {'username': identifier}))
        matches = list(users[:2])
        if len(matches) != 1:
            message = 'No account matches this email or username.' if not matches else 'Several accounts use this email. Use the username.'
            return Response({'identifier': [message]}, status=status.HTTP_400_BAD_REQUEST)
        user = matches[0]
        if user.is_staff or user.is_superuser:
            return Response({'identifier': ['Staff accounts cannot be organization members.']}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with transaction.atomic():
                member = OrganizationMember.objects.create(organization=organization, user=user, role=role, added_by=request.user)
        except IntegrityError:
            return Response({'identifier': ['This account is already a member.']}, status=status.HTTP_400_BAD_REQUEST)
        AuditLog.record(request.user, 'organization.member_added', organization, {'user': user.pk, 'role': role})
        return Response(MemberSerializer(member).data, status=status.HTTP_201_CREATED)


class MemberDetailView(APIView):
    permission_classes = [CanUseOrganizations]

    def delete(self, request, pk, member_id):
        organization = scoped_organization(request, pk)
        member = get_object_or_404(organization.members, pk=member_id)
        if not is_platform_admin(request.user) and (member.role == OrganizationMember.Role.ADMIN or member.user_id == request.user.pk):
            raise PermissionDenied('Only Coding Hub admins can remove organization admins.')
        member.delete()
        AuditLog.record(request.user, 'organization.member_removed', organization, {'user': member.user_id, 'role': member.role})
        return Response(status=status.HTTP_204_NO_CONTENT)


class MemberImportView(APIView):
    """Upload a CSV to preview the result; send it again with apply=true to make the changes."""
    permission_classes = [CanUseOrganizations]
    throttle_classes = [ImportThrottle]

    def post(self, request, pk):
        organization = scoped_organization(request, pk)
        upload = request.FILES.get('file')
        if not upload:
            return Response({'file': ['Choose a CSV file.']}, status=status.HTTP_400_BAD_REQUEST)
        try:
            plan = plan_import(organization, request.user, read_rows(upload))
        except CsvError as error:
            return Response({'file': [str(error)]}, status=status.HTTP_400_BAD_REQUEST)
        errors = sum(bool(item['error']) for item in plan)
        result = {'rows': public_plan(plan), 'errors': errors, 'applied': False}
        if str(request.data.get('apply', '')).lower() != 'true':
            return Response(result)
        if errors:
            return Response({**result, 'detail': 'Fix the rows with errors before importing.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({**result, 'applied': True, 'summary': apply_import(organization, request.user, plan)})
