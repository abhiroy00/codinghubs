from django.urls import path

from .student_profile import ProfilePhotoView, ProfileResumeView, StudentProfileView
from rest_framework_simplejwt.views import TokenRefreshView

from .interview import StateList, ResourceState
from .views import (
    AccountDeleteView,
    AccountExportView,
    GoogleLoginView,
    LogoutView,
    LoginView,
    SessionView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PasswordChangeView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    path('interview-state/', StateList.as_view()),
    path('interview-state/resource/', ResourceState.as_view()),
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('google/', GoogleLoginView.as_view(), name='auth-google'),
    path('session/', SessionView.as_view(), name='auth-session'),
    path('refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('password-reset/', PasswordResetRequestView.as_view(), name='auth-password-reset'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='auth-password-reset-confirm'),
    path('password/', PasswordChangeView.as_view(), name='auth-password-change'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('profile/', ProfileView.as_view(), name='auth-profile'),
    path('profile/student/', StudentProfileView.as_view(), name='student-profile'),
    path('profile/student/photo/', ProfilePhotoView.as_view(), name='student-profile-photo'),
    path('profile/student/resume/', ProfileResumeView.as_view(), name='student-profile-resume'),
    path('me/export/', AccountExportView.as_view(), name='auth-me-export'),
    path('me/delete/', AccountDeleteView.as_view(), name='auth-me-delete'),
]
