from pathlib import Path

from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.response import Response

from .access import accessible_lesson
from .models import LessonResource
from .views import PrivateLearningView


def resource_payload(resource):
    return {
        'id': resource.pk,
        'title': resource.title,
        'filename': resource.original_filename,
        'file_type': Path(resource.original_filename).suffix.lstrip('.').upper(),
        'file_size': resource.file_size,
        'download_url': f'/learning/concepts/{resource.concept.slug}/resources/{resource.pk}/download/',
    }


class LessonResourceListView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, slug):
        concept = accessible_lesson(request.user, slug)
        rows = LessonResource.objects.filter(concept=concept, is_published=True).order_by('title', 'pk')
        return Response([resource_payload(row) for row in rows])


class LessonResourceDownloadView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, slug, pk):
        concept = accessible_lesson(request.user, slug)
        resource = get_object_or_404(LessonResource, pk=pk, concept=concept, is_published=True)
        response = FileResponse(resource.file.open('rb'), as_attachment=True,
                                filename=resource.original_filename, content_type='application/octet-stream')
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
