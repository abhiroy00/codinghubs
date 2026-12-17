from django.urls import path
from rest_framework_simplejwt.views import TokenBlacklistView

from .notification_views import InboxView, MarkNotificationReadView, NotificationDeviceView, NotificationSettingsView
from .views import AttendanceView, BatchListView, ClassListView, RosterView, SessionJoinView, TimetableView
from .workspace import (
    BatchOverviewView, BatchManagementView, BatchManagementDetailView, ClassroomManagementView,
    ClassroomManagementDetailView, AllocationManagementView, AllocationManagementDetailView,
    SessionManagementView, SessionManagementDetailView, ManagementOptionsView,
    EducatorDirectoryView, EducatorLoginView, EducatorReviewDetailView,
    EducatorReviewQueueView, WorkspaceView,
)

urlpatterns = [
    path('batches/', BatchListView.as_view(), name='batch-list'),
    path('batches/overview/', BatchOverviewView.as_view(), name='batch-overview'),
    path('workspace/manage/options/', ManagementOptionsView.as_view(), name='batch-management-options'),
    path('workspace/manage/batches/', BatchManagementView.as_view(), name='batch-management'),
    path('workspace/manage/batches/<int:pk>/', BatchManagementDetailView.as_view(), name='batch-management-detail'),
    path('workspace/manage/classrooms/', ClassroomManagementView.as_view(), name='classroom-management'),
    path('workspace/manage/classrooms/<int:pk>/', ClassroomManagementDetailView.as_view(), name='classroom-management-detail'),
    path('workspace/manage/allocations/', AllocationManagementView.as_view(), name='allocation-management'),
    path('workspace/manage/allocations/<int:pk>/', AllocationManagementDetailView.as_view(), name='allocation-management-detail'),
    path('workspace/manage/sessions/', SessionManagementView.as_view(), name='session-management'),
    path('workspace/manage/sessions/<int:pk>/', SessionManagementDetailView.as_view(), name='session-management-detail'),
    path('batches/<int:batch_id>/sessions/', TimetableView.as_view(), name='batch-timetable'),
    path('sessions/<int:session_id>/roster/', RosterView.as_view(), name='batch-session-roster'),
    path('sessions/<int:session_id>/join/', SessionJoinView.as_view(), name='batch-session-join'),
    path('classes/', ClassListView.as_view(), name='student-live-classes'),
    path('notifications/', InboxView.as_view(), name='class-notifications'),
    path('notifications/<int:notification_id>/read/', MarkNotificationReadView.as_view(), name='class-notification-read'),
    path('notifications/settings/', NotificationSettingsView.as_view(), name='class-notification-settings'),
    path('notifications/device/', NotificationDeviceView.as_view(), name='class-notification-device'),
    path('sessions/<int:session_id>/attendance/<int:membership_id>/', AttendanceView.as_view(), name='batch-attendance'),
    path('workspace/', WorkspaceView.as_view(), name='lms-workspace'),
    path('workspace/logout/', TokenBlacklistView.as_view(), name='lms-workspace-logout'),
    path('educators/', EducatorDirectoryView.as_view(), name='educator-directory'),
    path('educator/login/', EducatorLoginView.as_view(), name='educator-login'),
    path('educator/submissions/', EducatorReviewQueueView.as_view(), name='educator-submissions'),
    path('educator/submissions/<uuid:pk>/', EducatorReviewDetailView.as_view(), name='educator-review'),
]
