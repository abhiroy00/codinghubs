from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment
from .models import Chapter, Concept, LearningCourse, LessonResource, Module


class LessonResourceAccessTests(TestCase):
    def setUp(self):
        users = get_user_model()
        self.staff = users.objects.create_superuser('resource-staff')
        self.student = users.objects.create_user('resource-student')
        self.other = users.objects.create_user('resource-other')
        category = CourseCategory.objects.create(slug='resource-category', name='Resources')
        product = Course.objects.create(category=category, slug='resource-course', name='Resource course')
        self.course = LearningCourse.objects.create(
            slug='resource-course', title='Resource course', category='Coding', summary='Resources',
            commerce_course=product, requires_enrollment=True, is_active=True,
        )
        module = Module.objects.create(number=1, slug='resource-module', title='Resources', course=self.course)
        chapter = Chapter.objects.create(module=module, title='Files', position=1)
        self.lesson = Concept.objects.create(
            chapter=chapter, title='File lesson', slug='file-lesson', position=1, version=1,
            published={'title': 'File lesson', 'content': {}},
        )
        Enrollment.objects.create(user=self.student, course=product, granted_by=self.staff)
        self.api = APIClient()
        self.api.force_authenticate(self.student)

    def add_resource(self, *, published=True):
        row = LessonResource(
            concept=self.lesson, title='Lesson handout', original_filename='handout.pdf',
            file_size=9, is_published=published,
        )
        row.file.save('handout.pdf', SimpleUploadedFile('handout.pdf', b'%PDF-test', content_type='application/pdf'), save=False)
        row.save()
        self.addCleanup(lambda: row.file.storage.delete(row.file.name))
        return row

    def test_download_is_authenticated_course_scoped_and_private(self):
        resource = self.add_resource()
        listing = reverse('lesson-resources', args=[self.lesson.slug])
        response = self.api.get(listing)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['filename'], 'handout.pdf')
        self.assertEqual(response.data[0]['file_size'], 9)
        self.assertEqual(response.data[0]['file_type'], 'PDF')

        download = self.api.get(reverse('lesson-resource-download', args=[self.lesson.slug, resource.pk]))
        self.assertEqual(download.status_code, 200)
        self.assertIn('no-store', download['Cache-Control'])
        self.assertEqual(b''.join(download.streaming_content), b'%PDF-test')

        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.get(listing).status_code, 404)
        self.assertEqual(other.get(reverse('lesson-resource-download', args=[self.lesson.slug, resource.pk])).status_code, 404)

    def test_unpublished_resource_is_not_listed_or_downloadable(self):
        resource = self.add_resource(published=False)
        listing = reverse('lesson-resources', args=[self.lesson.slug])
        self.assertEqual(self.api.get(listing).data, [])
        self.assertEqual(self.api.get(reverse('lesson-resource-download', args=[self.lesson.slug, resource.pk])).status_code, 404)
