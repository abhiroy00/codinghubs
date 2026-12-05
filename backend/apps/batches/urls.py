from django.urls import path
from rest_framework_simplejwt.views import TokenBlacklistView

from .views import AttendanceView, BatchListView, RosterView, TimetableView
from .workspace import (
    BatchOverviewView, EducatorDirectoryView, EducatorLoginView, EducatorReviewDetailView,
    EducatorReviewQueueView, WorkspaceView,
)

urlpatterns = [
    path('batches/', BatchListView.as_view(), name='batch-list'),
    path('batches/overview/', BatchOverviewView.as_view(), name='batch-overview'),
    path('batches/<int:batch_id>/sessions/', TimetableView.as_view(), name='batch-timetable'),
    path('sessions/<int:session_id>/roster/', RosterView.as_view(), name='batch-session-roster'),
    path('sessions/<int:session_id>/attendance/<int:membership_id>/', AttendanceView.as_view(), name='batch-attendance'),
    path('workspace/', WorkspaceView.as_view(), name='lms-workspace'),
    path('workspace/logout/', TokenBlacklistView.as_view(), name='lms-workspace-logout'),
    path('educators/', EducatorDirectoryView.as_view(), name='educator-directory'),
    path('educator/login/', EducatorLoginView.as_view(), name='educator-login'),
    path('educator/submissions/', EducatorReviewQueueView.as_view(), name='educator-submissions'),
    path('educator/submissions/<uuid:pk>/', EducatorReviewDetailView.as_view(), name='educator-review'),
]
