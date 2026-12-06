from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.content.models import Blog
from apps.courses.models import Course, CourseCategory
from apps.jobs.models import Job

URL = '/api/admin/seo/report/'


class SeoReportTests(TestCase):
    def setUp(self):
        users = get_user_model()
        self.api = APIClient()
        self.api.force_authenticate(users.objects.create_user('ops', is_staff=True))
        self.student = users.objects.create_user('learner')
        category = CourseCategory.objects.create(slug='ai', name='AI')
        Course.objects.create(category=category, slug='genai', name='Generative AI', is_custom=True, seo_title='Generative AI course in Delhi with projects',
                              meta_description='Learn generative AI with Python, retrieval and projects. Weekday and weekend batches in Delhi and online.')
        Course.objects.create(category=category, slug='python', name='Python', is_custom=True)
        Course.objects.create(category=category, slug='catalogue', name='Catalogue course')
        Course.objects.create(category=category, slug='old', name='Old course', is_active=False)

    def problems(self):
        response = self.api.get(URL)
        self.assertEqual((response.status_code, response['Cache-Control']), (200, 'private, no-store'))
        return response.data, {(row['kind'], row['title'], row['problem'], row['severity']) for row in response.data['issues']}

    def test_staff_only(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)
        student = APIClient()
        student.force_authenticate(self.student)
        self.assertEqual(student.get(URL).status_code, 403)

    def test_reports_editorial_course_and_job_gaps(self):
        now = timezone.now()
        Blog.objects.create(title='Vector databases explained', slug='vectors', content='<p>Short post.</p>', status='published', published_at=now,
                            featured_image='/media/blog/v.png', meta_description='Too short.')
        Blog.objects.create(title='Draft post', slug='draft', content='<p>x</p>', featured_image='/media/x.png', status='draft')
        Job.objects.create(slug='old-role', title='Data analyst', company_name='Acme', description='Role', is_published=True,
                           application_deadline=timezone.localdate() - timedelta(days=1))
        Job.objects.create(slug='open-role', title='Backend developer', company_name='Acme', description='Role', is_published=True,
                           application_deadline=timezone.localdate() + timedelta(days=5))
        data, problems = self.problems()
        self.assertIn(('Blog post', 'Vector databases explained', 'Featured image has no alt text.', 'error'), problems)
        self.assertIn(('Blog post', 'Vector databases explained', 'Meta description is 10 characters; aim for 70–160.', 'warning'), problems)
        self.assertIn(('Blog post', 'Vector databases explained', 'Fewer than 300 words of content.', 'warning'), problems)
        self.assertIn(('Job', 'Data analyst', 'The application deadline has passed but the job is still listed.', 'error'), problems)
        self.assertIn(('Course', 'Python', 'SEO title is empty, so an automatic one is used. Write one for a clearer search result.', 'warning'), problems)
        titles = {title for _, title, _, _ in problems}
        self.assertFalse(titles & {'Draft post', 'Backend developer', 'Generative AI', 'Old course', 'Catalogue course'})
        self.assertEqual(data['errors'], 2)
        self.assertEqual(data['issues'][0]['severity'], 'error')

    def test_duplicate_titles_are_flagged_on_each_page(self):
        Course.objects.filter(slug='python').update(seo_title='Generative AI course in Delhi with projects',
                                                    meta_description='x' * 100)
        _, problems = self.problems()
        duplicates = {(kind, title) for kind, title, problem, _ in problems if problem.startswith('Shares its title')}
        self.assertEqual(duplicates, {('Course', 'Generative AI'), ('Course', 'Python')})
