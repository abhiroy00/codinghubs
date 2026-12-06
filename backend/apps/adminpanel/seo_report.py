"""Rule-based SEO checks across published content, so staff can fix gaps without reading every page.

These are guides from the SEO plan (docs/platform/SEO_PLAN.md), not ranking guarantees. No AI is involved.
"""
from collections import defaultdict

from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.content.models import Blog, CaseStudy
from apps.content.sanitize import word_count
from apps.courses.models import Course
from apps.jobs.models import Job
from apps.learning.models import Concept
from apps.shop.models import Project, ProjectGuide
from .views import IsStaff

TITLE = (30, 60)
DESCRIPTION = (70, 160)
MIN_WORDS = 300


def issue(kind, item, title, problem, edit, severity='warning'):
    return {'kind': kind, 'id': item.pk, 'title': title, 'problem': problem, 'edit': edit, 'severity': severity}


def length_problem(label, value, bounds):
    low, high = bounds
    if not value:
        return f'{label} is missing.'
    if not low <= len(value) <= high:
        return f'{label} is {len(value)} characters; aim for {low}–{high}.'
    return ''


def editorial(kind, item, edit, body):
    """Checks for blog posts, case studies, projects and guides, which share the SeoMixin fields and a featured image."""
    found = []
    if item.featured_image and not item.featured_image_alt.strip():
        found.append(issue(kind, item, item.title, 'Featured image has no alt text.', edit, 'error'))
    # Blank SEO fields fall back to the title and excerpt, so only filled-in values are length-checked.
    if item.meta_description and (problem := length_problem('Meta description', item.meta_description, DESCRIPTION)):
        found.append(issue(kind, item, item.title, problem, edit))
    if item.seo_title and (problem := length_problem('SEO title', item.seo_title, TITLE)):
        found.append(issue(kind, item, item.title, problem, edit))
    if body is not None and word_count(body) < MIN_WORDS:
        found.append(issue(kind, item, item.title, f'Fewer than {MIN_WORDS} words of content.', edit))
    return found


def build_report():
    rows, titles = [], defaultdict(list)
    sources = [
        ('Blog post', Blog.objects.public(), lambda i: f'/blogs/edit/{i.pk}', lambda i: i.content),
        ('Case study', CaseStudy.objects.public(), lambda i: f'/case-studies/edit/{i.pk}', None),
        ('Project', Project.objects.public(), lambda i: f'/projects/edit/{i.pk}', None),
        ('Project guide', ProjectGuide.objects.public(), lambda i: f'/project-guides/edit/{i.pk}', None),
    ]
    for kind, queryset, edit, body in sources:
        for item in queryset:
            rows += editorial(kind, item, edit(item), body(item) if body else None)
            titles[(item.seo_title or item.title).strip().casefold()].append((kind, item, edit(item)))

    # Catalogue courses keep their copy in the website code; only courses built in the admin panel are editable here.
    for course in Course.objects.filter(is_active=True, is_custom=True):
        edit = f'/courses/{course.pk}/edit'
        for label, value, bounds in (('SEO title', course.seo_title, TITLE), ('Meta description', course.meta_description, DESCRIPTION)):
            # The course page falls back to text built from the name and summary when these are empty.
            problem = (f'{label} is empty, so an automatic one is used. Write one for a clearer search result.' if not value
                       else length_problem(label, value, bounds))
            if problem:
                rows.append(issue('Course', course, course.name, problem, edit))
        titles[(course.seo_title or course.name).strip().casefold()].append(('Course', course, edit))

    for lesson in Concept.objects.filter(version__gt=0).only('pk', 'title', 'published'):
        description = lesson.published.get('seo_description', '')
        if problem := length_problem('SEO description', description, (DESCRIPTION[0], 300)):
            rows.append(issue('Lesson', lesson, lesson.published.get('title', lesson.title), problem, f'/learning/{lesson.pk}'))

    today = timezone.localdate()
    for job in Job.objects.filter(is_published=True, is_expired=False, application_deadline__lt=today):
        rows.append(issue('Job', job, job.title, 'The application deadline has passed but the job is still listed.', '/jobs', 'error'))

    for key, items in titles.items():
        if key and len(items) > 1:
            names = ', '.join(f'{kind} "{item}"' for kind, item, _ in items)
            for kind, item, edit in items:
                rows.append(issue(kind, item, str(item), f'Shares its title with {len(items) - 1} other page(s): {names}.', edit))

    rows.sort(key=lambda row: (row['severity'] != 'error', row['kind'], row['title']))
    return rows


class SeoReportView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        rows = build_report()
        response = Response({
            'generated_at': timezone.now(),
            'errors': sum(row['severity'] == 'error' for row in rows),
            'warnings': sum(row['severity'] == 'warning' for row in rows),
            'issues': rows,
        })
        response['Cache-Control'] = 'private, no-store'
        return response
