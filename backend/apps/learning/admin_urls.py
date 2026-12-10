from django.urls import path
from .authoring import Action, ConceptDetail, ConceptList, History, HistoryDetail, Metadata
from .assessments import ReviewDetailView, ReviewQueueView
from .documents import DocumentsView, DocumentDetailView
from .research import SourceViewSet, ClaimViewSet
from .series_admin import SeriesArchiveView, SeriesDetailView, SeriesListView, SeriesOrderView, SeriesPublishView, SeriesRestoreView, VideoDetailView
from .covers_admin import CourseCoverView

urlpatterns = [
    path('learning/series/', SeriesListView.as_view(), name='admin-series'),
    path('learning/series/<int:pk>/', SeriesDetailView.as_view(), name='admin-series-detail'),
    path('learning/series/<int:pk>/cover/', CourseCoverView.as_view(), name='admin-series-cover'),
    path('learning/series/<int:pk>/order/', SeriesOrderView.as_view(), name='admin-series-order'),
    path('learning/series/<int:pk>/publish/', SeriesPublishView.as_view(), name='admin-series-publish'),
    path('learning/series/<int:pk>/archive/', SeriesArchiveView.as_view(), name='admin-series-archive'),
    path('learning/series/<int:pk>/restore/', SeriesRestoreView.as_view(), name='admin-series-restore'),
    path('learning/videos/<int:pk>/', VideoDetailView.as_view(), name='admin-video'),
    path('learning/documents/', DocumentsView.as_view()),
    path('learning/documents/<int:pk>/', DocumentDetailView.as_view()),
    path('learning/research/sources/', SourceViewSet.as_view({'get': 'list', 'post': 'create'})),
    path('learning/research/sources/<int:pk>/', SourceViewSet.as_view({'get': 'retrieve', 'patch': 'partial_update'})),
    path('learning/research/claims/', ClaimViewSet.as_view({'get': 'list', 'post': 'create'})),
    path('learning/research/claims/<int:pk>/', ClaimViewSet.as_view({'get': 'retrieve', 'patch': 'partial_update'})),
    path('learning/submissions/', ReviewQueueView.as_view()),
    path('learning/submissions/<uuid:pk>/', ReviewDetailView.as_view()),
    path('learning/concepts/', ConceptList.as_view()),
    path('learning/metadata/', Metadata.as_view()),
    path('learning/concepts/<int:pk>/', ConceptDetail.as_view()),
    path('learning/concepts/<int:pk>/history/', History.as_view()),
    path('learning/concepts/<int:pk>/history/<int:revision_id>/', HistoryDetail.as_view()),
    path('learning/concepts/<int:pk>/<str:action>/', Action.as_view()),
]
