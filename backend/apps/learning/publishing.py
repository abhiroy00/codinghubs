"""When a learning course may be published. Shared by Django admin and the admin panel API."""
from django.db.models import Count, Exists, OuterRef, Q

from .models import Module
from .views import published_video_count


def with_readiness(queryset):
    lesson_path = 'modules__chapters__concepts'
    empty_modules = Module.objects.filter(course_id=OuterRef('pk')).exclude(chapters__concepts__version__gt=0)
    return queryset.annotate(
        lesson_count=Count(lesson_path),
        published_count=Count(lesson_path, filter=Q(modules__chapters__concepts__version__gt=0)),
        has_empty_module=Exists(empty_modules),
        video_count=published_video_count(),
    )


def content_ready(course):
    """Publish complete curricula, or any course with at least one visible video."""
    # A video series may be ready before its optional written curriculum. Unpublished
    # concepts stay inaccessible and are filtered from the learner curriculum API.
    if course.video_count:
        return True
    if course.lesson_count:
        return course.published_count == course.lesson_count and not course.has_empty_module
    return False


def can_publish_courses(user):
    return user.has_perm('learning.change_learningcourse') and user.has_perm('learning.publish_concept')
