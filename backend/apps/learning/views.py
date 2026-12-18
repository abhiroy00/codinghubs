from copy import deepcopy
from django.conf import settings
from django.db import models, transaction
from django.db.models import Count, Exists, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Concept, LearningCourse, Module, Progress, QuizAttempt, VideoLesson, VideoNote
from .covers import course_cover_urls
from .assessments import passed_assignments
from .access import accessible_concepts, accessible_courses, accessible_lesson, can_preview
from .activity import record_learning
from .quality import PARTS


def public_content(snapshot):
    result = deepcopy(snapshot)
    assessment = result.get('content', {}).get('assessment', {})
    for q in assessment.get('quiz', []):
        q.pop('answer', None)
        q.pop('explanation', None)
    return result


def reading_minutes(snapshot):
    words = sum(
        len(block.get('body', '').split())
        for part in snapshot.get('content', {}).values()
        for block in part.get('blocks', [])
        if isinstance(block, dict) and isinstance(block.get('body'), str)
    )
    return max(1, words // 180)


def published_video_count():
    videos = VideoLesson.objects.filter(course=OuterRef('pk'), is_published=True).order_by().values('course')
    return Coalesce(Subquery(videos.annotate(total=Count('pk')).values('total')), 0)


class PrivateLearningView(APIView):
    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response['Cache-Control'] = 'private, no-store'
        return response


class CurriculumView(PrivateLearningView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        modules = Module.objects.prefetch_related('chapters__concepts')
        video_series = False
        if course := request.query_params.get('course'):
            allowed = LearningCourse.objects.filter(slug=course, is_active=True).annotate(video_count=published_video_count())
            if not (request.query_params.get('preview') == '1' and can_preview(request.user)):
                allowed = allowed.filter(accessible_courses(request.user))
                video_series = allowed.filter(video_count__gt=0).exists()
            modules = modules.filter(course__in=allowed)
            if video_series:
                modules = modules.annotate(ready_concepts=Count('chapters__concepts', filter=Q(chapters__concepts__version__gt=0))) \
                    .filter(ready_concepts__gt=0)
        else:
            modules = modules.filter(course__isnull=True)
        result = []
        for index, module in enumerate(modules, 1):
            chapters = []
            for chapter in module.chapters.all():
                concepts = [concept for concept in chapter.concepts.all() if not video_series or concept.version]
                if video_series and not concepts:
                    continue
                chapters.append({'title': chapter.title, 'concepts': [{
                    'slug': concept.slug, 'title': concept.published.get('title', concept.title),
                    'available': bool(concept.version), 'status': 'published' if concept.version else concept.status,
                    'difficulty': concept.published.get('difficulty', concept.difficulty),
                    'minutes': reading_minutes(concept.published) if concept.version else None,
                } for concept in concepts]})
            result.append({
                'id': module.pk, 'number': index if request.query_params.get('course') else module.number, 'title': module.title, 'slug': module.slug,
                'objectives': module.objectives, 'chapters': chapters,
            })
        return Response(result)


class CourseCatalogView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        courses = LearningCourse.objects.filter(is_active=True).select_related('commerce_course__brochure')
        if search := request.query_params.get('q', '').strip()[:120]:
            courses = courses.filter(Q(title__icontains=search) | Q(summary__icontains=search) | Q(category__icontains=search))
        for field in ('category', 'level'):
            if value := request.query_params.get(field, '').strip()[:100]:
                courses = courses.filter(**{f'{field}__iexact': value})
        courses = courses.annotate(
            module_count=Count('modules', filter=Q(modules__chapters__concepts__version__gt=0), distinct=True),
            concept_count=Count('modules__chapters__concepts', filter=Q(modules__chapters__concepts__version__gt=0)),
            published_count=Count('modules__chapters__concepts', filter=Q(modules__chapters__concepts__version__gt=0)),
            video_count=published_video_count(),
            cover_youtube_id=Subquery(VideoLesson.objects.filter(course=OuterRef('pk'), is_published=True).order_by('position', 'pk').values('youtube_id')[:1]),
        ).order_by('position', 'title', 'pk')
        student_catalog = request.query_params.get('student') == '1'
        if student_catalog:
            accessible = LearningCourse.objects.filter(accessible_courses(request.user), pk=OuterRef('pk'))
            first_lesson = Concept.objects.filter(
                chapter__module__course=OuterRef('pk'), version__gt=0,
            ).order_by('chapter__module__number', 'chapter__position', 'position', 'pk')
            courses = courses.annotate(can_study=Exists(accessible), first_lesson_slug=Subquery(first_lesson.values('slug')[:1]))
        result = []
        for course in courses:
            cover_url, cover_small_url = course_cover_urls(course, course.cover_youtube_id)
            result.append({
                **{key: getattr(course, key) for key in ('slug', 'title', 'category', 'summary', 'level', 'effort_hours', 'prerequisites', 'outcomes', 'skills', 'projects', 'sources')},
                'cover_url': cover_url,
                'cover_small_url': cover_small_url,
                'requires_enrollment': course.requires_enrollment,
                'commerce_course_slug': course.commerce_course.slug if course.commerce_course and course.commerce_course.is_active else None,
                'module_count': course.module_count, 'concept_count': course.concept_count,
                'published_count': course.published_count, 'video_count': course.video_count,
                **({
                    'can_study': course.can_study,
                    'first_lesson_slug': course.first_lesson_slug if course.can_study else None,
                } if student_catalog else {}),
            })
        response = Response(result)
        if student_catalog:
            response['Cache-Control'] = 'private, no-store'
        return response


class DeploymentStatusView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        response = Response({'release': settings.RELEASE_SHA, 'catalog_ready': LearningCourse.objects.filter(is_active=True).exists(),
                             'notes_compare_and_set': True})
        response['Cache-Control'] = 'no-store'
        return response


class ConceptView(PrivateLearningView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        concept = get_object_or_404(Concept.objects.select_related('chapter__module__course'), slug=slug)
        if concept.chapter.module.course_id and not concept.chapter.module.course.is_active:
            return Response({'detail': 'This learning path is unavailable.'}, status=404)
        if course := request.query_params.get('course'):
            if not concept.chapter.module.course_id or concept.chapter.module.course.slug != course:
                return Response({'detail': 'This lesson does not belong to the requested course.'}, status=404)
        preview = request.query_params.get('preview') == '1'
        if preview:
            if not can_preview(request.user):
                self.permission_denied(request)
            data = {k: deepcopy(getattr(concept, k)) for k in ('title', 'content', 'difficulty', 'outcomes', 'references', 'seo_description')}
            data['prerequisites'] = list(concept.prerequisites.values_list('slug', flat=True))
        elif concept.version:
            get_object_or_404(Concept.objects.filter(accessible_concepts(request.user)), pk=concept.pk)
            data = public_content(concept.published)
        else:
            return Response({'detail': 'This concept is being prepared and has not been published.'}, status=404)
        course_info = concept.chapter.module.course
        data.update(slug=slug, version=concept.version, preview=preview, module=concept.chapter.module.title,
                    requires_enrollment=bool(course_info and course_info.requires_enrollment), minutes=reading_minutes(data))
        return Response(data)


class ProgressInput(serializers.Serializer):
    version = serializers.IntegerField(min_value=1)
    parts = serializers.ListField(child=serializers.ChoiceField(choices=PARTS), max_length=4, required=False)
    bookmark = serializers.BooleanField(required=False)
    notes = serializers.CharField(max_length=20000, allow_blank=True, required=False)
    expected_notes = serializers.CharField(max_length=20000, allow_blank=True, required=False, trim_whitespace=False)

    def validate(self, attrs):
        if 'expected_notes' in attrs and 'notes' not in attrs:
            raise serializers.ValidationError({'expected_notes': 'Include notes when supplying a comparison snapshot.'})
        return attrs


def progress_data(p, assignment_scores=None):
    if assignment_scores is None:
        assignment_scores = passed_assignments(p.user_id, [p.concept_id])
    completed = p.version == p.concept.version and len(set(p.parts)) == 4 and p.best_score >= 80
    assignment_score = assignment_scores.get((p.concept_id, p.concept.version))
    course = p.concept.chapter.module.course if p.concept.chapter.module.course_id else None
    return {'slug': p.concept.slug, 'title': p.concept.published.get('title', p.concept.title), 'version': p.version, 'parts': p.parts, 'bookmark': p.bookmark,
            'notes': p.notes, 'best_score': p.best_score, 'completed': completed,
            'course': {'slug': course.slug, 'title': course.title} if course else None,
            'assignment_score': assignment_score, 'assignment_passed': assignment_score is not None,
            'mastered': completed and assignment_score is not None}


class ProgressView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        scores = passed_assignments(request.user)
        rows = Progress.objects.filter(accessible_concepts(request.user, 'concept__'), user=request.user).select_related('concept__chapter__module__course')
        return Response([progress_data(p, scores) for p in rows])

    @transaction.atomic
    def patch(self, request, slug):
        concept = accessible_lesson(request.user, slug, lock=True)
        serializer = ProgressInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data.pop('version') != concept.version:
            return Response({'detail': 'Lesson updated. Reload before saving progress.'}, status=409)
        expected_notes = data.pop('expected_notes', serializers.empty)
        p, created = Progress.objects.get_or_create(user=request.user, concept=concept)
        p = Progress.objects.select_for_update().get(pk=p.pk)
        if expected_notes is not serializers.empty and p.notes != expected_notes:
            # A failed first-write comparison must not create an otherwise empty progress row.
            if created:
                transaction.set_rollback(True)
            return Response({'detail': 'Account notes changed. Refresh before syncing this draft.'}, status=409)
        same_version = p.version == concept.version
        previous_parts = set(p.parts) if same_version else set()
        was_completed = same_version and len(previous_parts) == 4 and p.best_score >= 80
        if p.version != concept.version:
            p.parts, p.best_score = [], 0
        p.version = concept.version
        for k, v in data.items():
            setattr(p, k, list(dict.fromkeys(v)) if k == 'parts' else v)
        if 'bookmark' in data:
            p.bookmark_deleted_at = None if p.bookmark else timezone.now()
        p.save()
        if 'notes' in data:
            concept_module = concept.chapter.module
            if p.notes:
                note, _ = VideoNote.objects.get_or_create(
                    user=request.user, legacy_progress=p,
                    defaults={
                        'course': concept_module.course, 'module': concept_module, 'concept': concept,
                        'title': concept.published.get('title') or concept.title, 'content': p.notes,
                        'content_format': 'plain',
                    },
                )
                if note.content != p.notes or note.content_format != 'plain':
                    note.content, note.content_format = p.notes, 'plain'
                    note.document_version += 1
                    note.save(update_fields=['content', 'content_format', 'document_version', 'updated_at'])
            else:
                VideoNote.objects.filter(user=request.user, legacy_progress=p).update(content='', document_version=models.F('document_version') + 1, updated_at=timezone.now())
        is_completed = len(set(p.parts)) == 4 and p.best_score >= 80
        lesson_delta = int(is_completed and not was_completed)
        if set(p.parts) - previous_parts or lesson_delta:
            record_learning(request.user, lessons_completed=lesson_delta)
        return Response(progress_data(p))


class QuizView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, slug):
        concept = accessible_lesson(request.user, slug, lock=True)
        quiz = concept.published['content']['assessment'].get('quiz', [])
        answers = request.data.get('answers')
        if type(request.data.get('version')) is not int or request.data.get('version') != concept.version:
            return Response({'detail': 'Lesson updated. Reload the assessment.'}, status=409)
        if not quiz or not isinstance(answers, list) or len(answers) != len(quiz) or any(type(a) is not int or not 0 <= a < len(q['options']) for a, q in zip(answers, quiz)):
            return Response({'detail': 'Submit one valid option index for every question.'}, status=400)
        correct = [a == q['answer'] for a, q in zip(answers, quiz)]
        score = round(100 * sum(correct) / len(quiz))
        QuizAttempt.objects.create(user=request.user, concept=concept, concept_version=concept.version,
                                   answers=answers, score=score, question_count=len(quiz), correct_count=sum(correct))
        p, _ = Progress.objects.get_or_create(user=request.user, concept=concept)
        p = Progress.objects.select_for_update().get(pk=p.pk)
        was_completed = p.version == concept.version and len(set(p.parts)) == 4 and p.best_score >= 80
        if p.version != concept.version:
            p.parts, p.best_score = [], 0
        p.version = concept.version
        p.best_score = max(p.best_score, score)
        p.save()
        is_completed = len(set(p.parts)) == 4 and p.best_score >= 80
        record_learning(request.user, lessons_completed=int(is_completed and not was_completed))
        return Response({'score': score, 'feedback': [{'correct': c, 'explanation': q['explanation']} for c, q in zip(correct, quiz)], 'progress': progress_data(p)})
