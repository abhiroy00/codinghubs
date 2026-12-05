from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from apps.foundation import views as foundation
from apps.learning.lms import MyLearningView
from apps.learning.ssr import academy_page, learning_page, sitemap as learning_sitemap

urlpatterns = [
    path('api/health/ready/', foundation.readiness, name='database-readiness'),
    path('api/schema/', foundation.schema, name='foundation-schema'),
    path('api/lms/v1/my-learning/', MyLearningView.as_view(), name='my-learning'),
    path('api/lms/v1/', include('apps.batches.urls')),
    path('learn/', academy_page),
    path('learn/<slug:course>/', learning_page),
    path('learn/<slug:course>/<slug:slug>/', learning_page),
    path('sitemap-learning.xml', learning_sitemap),
    path('api/learning/', include('apps.learning.urls')),
    path('api/admin/', include('apps.learning.admin_urls')),
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.accounts.urls')),
    path('api/studio/v1/', include('apps.studio.urls')),
    path('api/leads/', include('apps.leads.urls')),
    path('api/courses/', include('apps.courses.urls')),
    path('api/ai/', include('apps.aicoach.urls')),
    path('api/payments/', include('apps.payments.urls')),
    path('api/enrollments/', include('apps.enrollments.urls')),
    path('api/admin/', include('apps.adminpanel.urls')),
    path('api/admin/', include('apps.studio.admin_urls')),
    path('api/tutors/', include('apps.tutors.urls')),
    path('api/gigs/', include('apps.gigs.urls')),
    path('api/jobs/', include('apps.jobs.urls')),
    path('api/admin/', include('apps.content.admin_urls')),
    path('api/admin/', include('apps.shop.admin_urls')),
    path('api/', include('apps.shop.urls')),
    path('api/', include('apps.content.urls')),
    path('', include('apps.content.ssr_urls')),
    path('', include('apps.shop.ssr_urls')),
    path('', include('apps.gigs.ssr_urls')),
]

if settings.DEBUG:  # local development only; in production nginx serves /media/ from the shared volume
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
