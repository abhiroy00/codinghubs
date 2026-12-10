"""Staff upload endpoint for public course artwork used by the LMS and mobile clients."""
import logging
import uuid
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.shortcuts import get_object_or_404
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import LearningCourse
from .series_admin import SeriesPermission, courses, course_data

logger = logging.getLogger(__name__)
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 40_000_000
FORMATS = {'JPEG', 'PNG', 'WEBP'}


def store_cover(upload):
    if upload.size <= 0 or upload.size > MAX_BYTES:
        raise serializers.ValidationError({'file': 'Choose an image no larger than 5 MB.'})
    try:
        image = Image.open(upload)
        if image.format not in FORMATS or image.width * image.height > MAX_PIXELS:
            raise ValueError
        image.load()
    except (UnidentifiedImageError, ValueError, OSError, Image.DecompressionBombError) as error:
        raise serializers.ValidationError({'file': 'Upload a JPEG, PNG or WebP image (max 5 MB).'}) from error
    image = ImageOps.exif_transpose(image).convert('RGB')
    stem, saved = uuid.uuid4().hex, []
    try:
        for width in (480, 960):
            frame = image.copy()
            frame.thumbnail((width, width), Image.Resampling.LANCZOS)
            result = BytesIO()
            frame.save(result, 'WEBP', quality=82, method=6)
            saved.append(default_storage.save(f'learning-covers/{stem}-{width}.webp', ContentFile(result.getvalue())))
    except Exception:
        for key in saved:
            default_storage.delete(key)
        raise
    return saved[0], saved[1]


def delete_cover(*keys):
    for key in keys:
        if key:
            try:
                default_storage.delete(key)
            except OSError:
                logger.exception('Could not remove replaced learning course cover %s', key)


def cover_payload(course):
    return {
        'cover_url': f'{settings.MEDIA_URL}{course.cover_key}' if course.cover_key else None,
        'cover_small_url': f'{settings.MEDIA_URL}{course.cover_small_key}' if course.cover_small_key else None,
    }


class CourseCoverView(APIView):
    permission_classes = [SeriesPermission]
    parser_classes = [MultiPartParser, FormParser]
    permission_model = 'learningcourse'
    permission_action = 'change'

    def put(self, request, pk):
        get_object_or_404(LearningCourse, pk=pk)
        upload = request.FILES.get('file')
        if not upload:
            raise serializers.ValidationError({'file': 'Choose a course thumbnail image.'})
        small, large = store_cover(upload)
        try:
            with transaction.atomic():
                course = get_object_or_404(LearningCourse.objects.select_for_update(), pk=pk)
                old = (course.cover_small_key, course.cover_key)
                course.cover_small_key, course.cover_key = small, large
                course.save(update_fields=['cover_small_key', 'cover_key'])
                transaction.on_commit(lambda: delete_cover(*old))
        except Exception:
            delete_cover(small, large)
            raise
        course = courses().get(pk=course.pk)
        return Response({**course_data(course, request.user), **cover_payload(course)})

    def delete(self, request, pk):
        with transaction.atomic():
            course = get_object_or_404(LearningCourse.objects.select_for_update(), pk=pk)
            old = (course.cover_small_key, course.cover_key)
            course.cover_small_key = course.cover_key = ''
            course.save(update_fields=['cover_small_key', 'cover_key'])
            transaction.on_commit(lambda: delete_cover(*old))
        return Response(status=204)
