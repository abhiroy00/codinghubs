from django.urls import path

from .views import MemberDetailView, MemberImportView, MemberListView, OrganizationDetailView, OrganizationListView

urlpatterns = [
    path('organizations/', OrganizationListView.as_view(), name='admin-organizations'),
    path('organizations/<int:pk>/', OrganizationDetailView.as_view(), name='admin-organization'),
    path('organizations/<int:pk>/members/', MemberListView.as_view(), name='admin-organization-members'),
    path('organizations/<int:pk>/members/<int:member_id>/', MemberDetailView.as_view(), name='admin-organization-member'),
    path('organizations/<int:pk>/members/import/', MemberImportView.as_view(), name='admin-organization-import'),
]
