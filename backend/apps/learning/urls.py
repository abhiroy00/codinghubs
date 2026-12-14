from django.urls import path
from .views import ConceptView, CourseCatalogView, CurriculumView, DeploymentStatusView, ProgressView, QuizView
from .assessments import LearningSummaryView, QuizHistoryView, SubmissionsView
from .documents import DocumentsView, DocumentDetailView, DocumentDownloadView
from .mentor import LessonMentorView
from .banners import LearningBannerView
from .doubts import (DiscussionsView, DoubtDetailView, DoubtMessageDetailView, DoubtMessagePinView,
                     DoubtMessageVoteView, DoubtNotificationListView, DoubtReviewQueueView,
                     DoubtThreadMessagesView, LessonDoubtsView)
from .video_series import PublicVideoSeriesView, VideoProgressView, VideoSeriesView
from .video_workspace import (VideoBookmarkCollectionView, VideoBookmarkDetailView, VideoBookmarksView,
                              VideoCourseResourcesView, VideoNoteCollectionView, VideoNoteDetailView, VideoNotesView)
from .lesson_resources import LessonResourceDownloadView, LessonResourceListView
from .analytics import StudentLearningAnalyticsView
from rest_framework.routers import SimpleRouter
from .research import ClaimViewSet, SourceViewSet

router = SimpleRouter()
router.register('research/sources', SourceViewSet)
router.register('research/claims', ClaimViewSet)

urlpatterns = [
    path('banners/', LearningBannerView.as_view(), name='learning-banners'),
    path('doubts/review/', DoubtReviewQueueView.as_view(), name='lesson-doubt-review'),
    path('discussions/', DiscussionsView.as_view(), name='learning-discussions'),
    path('doubt-notifications/', DoubtNotificationListView.as_view(), name='learning-doubt-notifications'),
    path('doubt-notifications/<int:notification_id>/read/', DoubtNotificationListView.as_view(), name='learning-doubt-notification-read'),
    path('doubts/<uuid:pk>/messages/', DoubtThreadMessagesView.as_view(), name='lesson-doubt-messages'),
    path('doubts/<uuid:pk>/', DoubtDetailView.as_view(), name='lesson-doubt-detail'),
    path('doubt-messages/<int:pk>/', DoubtMessageDetailView.as_view(), name='lesson-doubt-message-detail'),
    path('doubt-messages/<int:pk>/pin/', DoubtMessagePinView.as_view(), name='lesson-doubt-message-pin'),
    path('doubt-messages/<int:pk>/vote/', DoubtMessageVoteView.as_view(), name='lesson-doubt-message-vote'),
    path('concepts/<slug:slug>/doubts/', LessonDoubtsView.as_view(), name='lesson-doubts'),
    path('concepts/<slug:slug>/resources/', LessonResourceListView.as_view(), name='lesson-resources'),
    path('concepts/<slug:slug>/resources/<int:pk>/download/', LessonResourceDownloadView.as_view(), name='lesson-resource-download'),
    path('release/', DeploymentStatusView.as_view(), name='learning-release'),
    path('documents/', DocumentsView.as_view()),
    path('documents/download/', DocumentDownloadView.as_view()),
    path('documents/<int:pk>/', DocumentDetailView.as_view()),
    path('courses/', CourseCatalogView.as_view()),
    path('courses/<slug:course>/videos/', VideoSeriesView.as_view(), name='video-series'),
    path('courses/<slug:course>/public-videos/', PublicVideoSeriesView.as_view(), name='public-video-series'),
    path('videos/<int:pk>/progress/', VideoProgressView.as_view(), name='video-progress'),
    path('videos/<int:video_id>/notes/', VideoNotesView.as_view(), name='video-notes'),
    path('videos/<int:video_id>/bookmarks/', VideoBookmarksView.as_view(), name='video-bookmarks'),
    path('video-notes/', VideoNoteCollectionView.as_view(), name='video-note-collection'),
    path('video-notes/<int:pk>/', VideoNoteDetailView.as_view(), name='video-note-detail'),
    path('video-bookmarks/', VideoBookmarkCollectionView.as_view(), name='video-bookmark-collection'),
    path('video-bookmarks/<int:pk>/', VideoBookmarkDetailView.as_view(), name='video-bookmark-detail'),
    path('courses/<slug:course_slug>/video-resources/', VideoCourseResourcesView.as_view(), name='video-course-resources'),
    path('summary/', LearningSummaryView.as_view()),
    path('analytics/', StudentLearningAnalyticsView.as_view(), name='student-learning-analytics'),
    path('concepts/<slug:slug>/submissions/', SubmissionsView.as_view()),
    path('concepts/<slug:slug>/quiz-attempts/', QuizHistoryView.as_view()),
    path('curriculum/', CurriculumView.as_view()),
    path('progress/', ProgressView.as_view()),
    path('concepts/<slug:slug>/', ConceptView.as_view()),
    path('concepts/<slug:slug>/progress/', ProgressView.as_view(), name='learning-progress-update'),
    path('concepts/<slug:slug>/quiz/', QuizView.as_view()),
    path('concepts/<slug:slug>/mentor/', LessonMentorView.as_view()),
]
urlpatterns += router.urls
