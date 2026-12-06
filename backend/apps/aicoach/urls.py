from functools import wraps

from django.conf import settings
from django.http import JsonResponse
from django.urls import path

from .interview_views import (EndInterviewView, InterviewDetailView, InterviewHistoryView, NextQuestionView, StartInterviewView, SubmitAnswerView)
from .jobmatch_views import JobMatchAnalyzeView, JobMatchDetailView, JobMatchHistoryView
from .resume_views import ResumeAnalyzeView, ResumeDetailView, ResumeDownloadView, ResumeHistoryView, ResumeUploadView
from .views import EvaluateAnswerView, EvaluationDetailView, EvaluationHistoryView



def ai_feature(view):
    """AI coach endpoints answer 404 while AI features are switched off. Stored records are kept."""
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not settings.AI_FEATURES_ENABLED:
            return JsonResponse({'detail': 'This feature is not available.'}, status=404)
        return view(request, *args, **kwargs)
    return wrapped


urlpatterns = [
    path('evaluate-answer/', ai_feature(EvaluateAnswerView.as_view()), name='ai-evaluate-answer'),
    path('evaluate-answer/history/', ai_feature(EvaluationHistoryView.as_view()), name='ai-evaluate-history'),
    path('evaluate-answer/<int:pk>/', ai_feature(EvaluationDetailView.as_view()), name='ai-evaluate-detail'),
    path('mock-interview/start/', ai_feature(StartInterviewView.as_view()), name='ai-interview-start'),
    path('mock-interview/submit-answer/', ai_feature(SubmitAnswerView.as_view()), name='ai-interview-submit'),
    path('mock-interview/next-question/', ai_feature(NextQuestionView.as_view()), name='ai-interview-next'),
    path('mock-interview/end/', ai_feature(EndInterviewView.as_view()), name='ai-interview-end'),
    path('mock-interview/history/', ai_feature(InterviewHistoryView.as_view()), name='ai-interview-history'),
    path('mock-interview/history/<int:pk>/', ai_feature(InterviewDetailView.as_view()), name='ai-interview-detail'),
    path('resume/upload/', ai_feature(ResumeUploadView.as_view()), name='ai-resume-upload'),
    path('resume/analyze/', ai_feature(ResumeAnalyzeView.as_view()), name='ai-resume-analyze'),
    path('resume/history/', ai_feature(ResumeHistoryView.as_view()), name='ai-resume-history'),
    path('resume/<int:pk>/', ai_feature(ResumeDetailView.as_view()), name='ai-resume-detail'),
    path('resume/<int:pk>/download/', ai_feature(ResumeDownloadView.as_view()), name='ai-resume-download'),
    path('job-matcher/analyze/', ai_feature(JobMatchAnalyzeView.as_view()), name='ai-jobmatch-analyze'),
    path('job-matcher/history/', ai_feature(JobMatchHistoryView.as_view()), name='ai-jobmatch-history'),
    path('job-matcher/history/<int:pk>/', ai_feature(JobMatchDetailView.as_view()), name='ai-jobmatch-detail'),
]
