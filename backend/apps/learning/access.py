from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404

from apps.enrollments.access import eligible_enrollments
from .models import Concept


def accessible_courses(user, prefix=''):
    public = Q(**{f'{prefix}requires_enrollment': False})
    if user.is_authenticated:
        courses = eligible_enrollments().filter(user=user).values('course_id')
        public |= Q(**{f'{prefix}commerce_course_id__in': courses})
    return Q(**{f'{prefix}is_active': True}) & public


def accessible_concepts(user, prefix=''):
    course = f'{prefix}chapter__module__course'
    return Q(**{f'{course}__isnull': True}) | accessible_courses(user, f'{course}__')


def accessible_lesson(user, slug, *, lock=False):
    if lock:
        concept = get_object_or_404(Concept.objects.select_for_update(), slug=slug, version__gt=0)
        if not Concept.objects.filter(accessible_concepts(user), pk=concept.pk).exists():
            raise Http404
        return concept
    return get_object_or_404(Concept.objects.filter(accessible_concepts(user)), slug=slug)


def can_preview(user):
    return user.is_authenticated and user.is_active and user.is_staff and (
        user.has_perm('learning.view_concept') or user.has_perm('learning.change_concept')
    )
