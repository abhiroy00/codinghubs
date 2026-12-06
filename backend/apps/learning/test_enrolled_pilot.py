from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment

from .management.commands.seed_genai_pilot import pilot_content
from .models import Chapter, ClaimVerification, Concept, LearningCourse, Module, ResearchSource


@override_settings(LESSON_MENTOR_AI_ENABLED=False)
class EnrolledPilotTests(TestCase):
    def test_reviewed_lesson_enrollment_assessment_and_revocation(self):
        cache.clear()
        self.addCleanup(cache.clear)
        users = get_user_model()
        reviewer = users.objects.create_superuser('pilot-reviewer')
        learner = users.objects.create_user('pilot-learner')
        category = CourseCategory.objects.create(slug='pilot', name='Pilot')
        commerce = Course.objects.create(category=category, slug='pilot-course', name='Pilot course')
        course = LearningCourse.objects.create(slug='pilot-lab', title='Pilot lab', commerce_course=commerce,
                                               category='Pilot', summary='Rehearse a retrieval lesson.',
                                               requires_enrollment=True, is_active=False)
        module = Module.objects.create(number=1, slug='pilot-module', course=course, title='Retrieval foundations')
        chapter = Chapter.objects.create(module=module, position=1, title='Similarity')
        material = pilot_content()
        source_url = 'https://docs.python.org/3.12/library/math.html'
        lesson = Concept.objects.create(
            chapter=chapter, position=1, slug='pilot-cosine', title='Cosine similarity', content=material,
            status='approved', reviewed_by=reviewer, code_verified=True, outcomes=['Explain cosine similarity.'],
            references=[{'title': 'Python math reference', 'url': source_url}], seo_description='Compare vector directions.',
        )
        with self.assertRaisesMessage(ValidationError, 'Course lessons require current verified claims'):
            lesson.publish(reviewer)
        source = ResearchSource.objects.create(title='Python math reference', url=source_url, source_type='official_docs')
        claim = ClaimVerification.objects.create(concept=lesson, claim='The example computes a normalized dot product.',
            evidence='Fixture evidence for the publication and enrollment rehearsal.', status='VERIFIED',
            reviewed_by=reviewer, reviewed_at=timezone.now(), edit_version=lesson.edit_version)
        claim.sources.add(source)
        lesson.publish(reviewer, expected_edit_version=lesson.edit_version)
        lesson.refresh_from_db()
        self.client.force_login(reviewer)
        admin_url = reverse('admin:learning_learningcourse_changelist')
        self.assertRedirects(self.client.post(admin_url, {
            'action': 'publish_complete_courses', '_selected_action': course.pk, 'index': 0,
        }), admin_url)
        course.refresh_from_db()
        self.assertTrue(course.is_active)

        api = APIClient()
        api.force_authenticate(learner)
        endpoint = f'/api/learning/concepts/{lesson.slug}/'
        self.assertEqual(api.get(endpoint).status_code, 404)
        enrollment = Enrollment.objects.create(user=learner, course=commerce, granted_by=reviewer)
        learning = reverse('my-learning')
        self.assertEqual(api.get(learning).json()['results'][0]['resume_lesson_slug'], lesson.slug)
        response = api.get(endpoint)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('answer', response.json()['content']['assessment']['quiz'][0])
        mentor = api.post(endpoint + 'mentor/', {'version': lesson.version, 'question': 'Explain cosine similarity'}, format='json')
        self.assertEqual(mentor.status_code, 200)
        self.assertTrue(mentor.json()['sources'])

        quiz = api.post(endpoint + 'quiz/', {'version': lesson.version,
            'answers': [item['answer'] for item in material['assessment']['quiz']]}, format='json')
        self.assertEqual(quiz.json()['score'], 100)
        self.assertEqual(api.patch(endpoint + 'progress/', {'version': lesson.version, 'parts': list(material)}, format='json').status_code, 200)
        self.assertEqual(api.get(learning).json()['results'][0]['progress']['completed_lessons'], 1)
        submission = api.post(endpoint + 'submissions/', {'version': lesson.version, 'request_key': str(uuid4()),
            'response': 'Here is the implementation, test evidence and a description of the normalization step.'}, format='json')
        self.assertEqual(submission.status_code, 201)
        reviewer_api = APIClient()
        reviewer_api.force_authenticate(reviewer)
        review = reviewer_api.post(f'/api/admin/learning/submissions/{submission.json()["id"]}/', {
            'review_version': 0, 'score': 90, 'acceptance_confirmed': True,
            'feedback': 'The fixture meets the required acceptance checks.',
        }, format='json')
        self.assertEqual(review.status_code, 200)
        self.assertTrue(api.get(endpoint + 'submissions/').json()['results'][0]['passed'])

        enrollment.revoked_at = timezone.now()
        enrollment.save(update_fields=['revoked_at'])
        self.assertEqual(api.get(learning).json()['results'][0]['availability'], 'access_unavailable')
        self.assertEqual(api.get(endpoint).status_code, 404)
        self.assertEqual(api.get(endpoint + 'submissions/').status_code, 404)
