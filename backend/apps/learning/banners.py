"""Published student-app banners; administration stays in the existing Django admin."""
from django.db.models import Q
from rest_framework import permissions
from rest_framework.response import Response

from .models import LearningBanner
from .views import PrivateLearningView


class LearningBannerView(PrivateLearningView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        banners = LearningBanner.objects.filter(is_published=True).filter(
            ~Q(destination='course') | Q(course__is_active=True),
        ).select_related('course')
        return Response([{
            'id': banner.pk, 'photo_url': banner.photo_url, 'photo_alt': banner.photo_alt,
            'headline': banner.headline, 'destination': banner.destination,
            'course_slug': banner.course.slug if banner.course_id else None, 'display_order': banner.display_order,
        } for banner in banners])
