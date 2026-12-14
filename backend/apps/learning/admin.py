from django import forms
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied, ValidationError
from django.http import HttpResponse

from apps.enrollments.access import eligible_enrollments

from .models import AssignmentReview, AssignmentSubmission, Chapter, Concept, DraftRevision, EditConflict, LessonResource, Module, Progress, QuizAttempt, Revision
from .forms import ConceptForm
from .editing import EDITABLE, save_draft
from .models import VideoLesson
from .video_series import parse_duration, youtube_id
from .publishing import content_ready, with_readiness


@admin.register(Concept)
class ConceptAdmin(admin.ModelAdmin):
    form = ConceptForm
    list_display = ('title', 'chapter', 'status', 'version', 'code_verified')
    list_filter = ('status', 'chapter__module', 'difficulty')
    search_fields = ('title', 'slug')
    filter_horizontal = ('prerequisites',)
    readonly_fields = ('version', 'published', 'updated_at')
    actions = ['publish_reviewed']

    def changeform_view(self, request, object_id=None, form_url='', extra_context=None):
        try:
            return super().changeform_view(request, object_id, form_url, extra_context)
        except EditConflict:
            return HttpResponse('Another editor saved this lesson. Your changes were not saved. Go back to copy your text, then reload.', status=409)

    def save_model(self, request, obj, form, change):
        original = Concept.objects.get(pk=obj.pk) if change else None
        if not self.has_publish_permission(request):
            protected = {'status': obj.status, 'code_verified': obj.code_verified, 'reviewed_by_id': obj.reviewed_by_id}
            if any(value and (key != 'status' or value in ('approved', 'published')) and
                   (original is None or value != getattr(original, key)) for key, value in protected.items()):
                raise PermissionDenied('Review and publication permission is required for these fields.')
        if not change:
            return super().save_model(request, obj, form, change)
        saved = save_draft(obj.pk, form.cleaned_data['expected_edit_version'], request.user,
                           {**{k: getattr(obj, k) for k in EDITABLE},
                            'prerequisites': [c.pk for c in form.cleaned_data['prerequisites']]})
        obj.__dict__.update(saved.__dict__)

    def has_publish_permission(self, request):
        return request.user.has_perm('learning.publish_concept')

    def view_on_site(self, obj):
        return f'/learn/{obj.chapter.module.course.slug if obj.chapter.module.course_id else "ai-engineering"}/{obj.slug}/?preview=1'

    @admin.action(description='Publish approved lessons (validate all four parts)', permissions=['publish'])
    def publish_reviewed(self, request, queryset):
        for concept in queryset:
            try:
                concept.publish(request.user)
                self.message_user(request, f'Published {concept.title}.')
            except ValidationError as error:
                self.message_user(request, f'{concept.title}: {"; ".join(error.messages)}', messages.ERROR)


@admin.register(DraftRevision)
class DraftRevisionAdmin(admin.ModelAdmin):
    list_display = ('concept', 'edit_version', 'editor', 'reason', 'created_at')
    readonly_fields = ('concept', 'edit_version', 'snapshot', 'editor', 'reason', 'created_at')

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Revision)
class RevisionAdmin(admin.ModelAdmin):
    list_display = ('concept', 'version', 'reviewer', 'created_at')
    readonly_fields = ('concept', 'version', 'snapshot', 'reviewer', 'created_at')

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register(Module)
admin.site.register(Chapter)


@admin.register(LessonResource)
class LessonResourceAdmin(admin.ModelAdmin):
    list_display = ('title', 'concept', 'file_size', 'is_published', 'created_at')
    list_filter = ('is_published', 'concept__chapter__module__course')
    search_fields = ('title', 'original_filename', 'concept__title', 'concept__slug')
    fields = ('concept', 'title', 'file', 'is_published', 'original_filename', 'file_size', 'created_at')
    readonly_fields = ('original_filename', 'file_size', 'created_at')

    def save_model(self, request, obj, form, change):
        upload = form.cleaned_data.get('file')
        if upload and 'file' in request.FILES and hasattr(upload, 'size'):
            obj.original_filename = upload.name[:255]
            obj.file_size = upload.size
        super().save_model(request, obj, form, change)

from .models import ClaimVerification, ExtractedConcept, LearningCourse, ReferenceDocument, ReferencePage, ResearchSource


@admin.register(ReferenceDocument)
class ReferenceDocumentAdmin(admin.ModelAdmin):
    list_display = ('title', 'status', 'page_count', 'created_at')
    list_filter = ('status',)
    search_fields = ('title', 'author', 'sha256')
    readonly_fields = ('file', 'sha256', 'uploaded_by', 'status', 'page_count', 'metadata', 'toc', 'error', 'created_at')

    def has_add_permission(self, request):
        return False  # Upload through the authenticated research desk, including rights and size validation.


@admin.register(ReferencePage)
class ReferencePageAdmin(admin.ModelAdmin):
    list_display = ('document', 'number', 'status')
    list_filter = ('status', 'document')
    readonly_fields = ('document', 'number', 'text', 'notes')

    def has_add_permission(self, request):
        return False


@admin.register(ExtractedConcept)
class ExtractedConceptAdmin(admin.ModelAdmin):
    list_display = ('document', 'page_number', 'extraction_status', 'verification_status', 'lesson')
    list_filter = ('verification_status', 'extraction_status')
    search_fields = ('concept', 'document__title', 'lesson__title')


class VideoLessonForm(forms.ModelForm):
    youtube_id = forms.CharField(label='YouTube link or video ID', max_length=200,
                                 help_text='Upload the video to YouTube as Unlisted, then paste its link.')
    duration_seconds = forms.CharField(label='Duration', max_length=12, help_text='mm:ss, hh:mm:ss or seconds.')

    class Meta:
        model = VideoLesson
        fields = ('position', 'title', 'summary', 'youtube_id', 'duration_seconds', 'is_published')

    def clean_youtube_id(self):
        return youtube_id(self.cleaned_data['youtube_id'])

    def clean_duration_seconds(self):
        return parse_duration(self.cleaned_data['duration_seconds'])


class VideoLessonInline(admin.StackedInline):
    model = VideoLesson
    form = VideoLessonForm
    extra = 0
    ordering = ('position', 'pk')


@admin.register(LearningCourse)
class LearningCourseAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'level', 'requires_enrollment', 'is_active', 'course_mapping', 'published_lessons', 'published_videos')
    list_filter = ('category', 'level', 'is_active', 'requires_enrollment')
    search_fields = ('title', 'summary')
    prepopulated_fields = {'slug': ('title',)}
    readonly_fields = ('is_active', 'pilot_readiness')
    actions = ['publish_complete_courses', 'unpublish_courses']
    inlines = [VideoLessonInline]

    def get_queryset(self, request):
        return with_readiness(super().get_queryset(request).select_related('commerce_course'))

    @admin.display(description='Commerce course', ordering='commerce_course__name')
    def course_mapping(self, obj):
        if not obj.commerce_course_id:
            return 'Unmapped'
        return obj.commerce_course.name if obj.commerce_course.is_active else f'{obj.commerce_course.name} (inactive)'

    @admin.display(description='Published lessons', ordering='published_count')
    def published_lessons(self, obj):
        return f'{obj.published_count} of {obj.lesson_count}'

    @admin.display(description='Published videos', ordering='video_count')
    def published_videos(self, obj):
        return obj.video_count

    @admin.display(description='Enrolled pilot readiness')
    def pilot_readiness(self, obj):
        if not obj or not obj.pk:
            return 'Save the course to see pilot readiness.'
        blockers = []
        if not obj.is_active:
            blockers.append('Publish the course')
        if not obj.commerce_course_id:
            blockers.append('Map a commerce course')
        elif not obj.commerce_course.is_active:
            blockers.append('Activate the mapped commerce course')
        if not obj.requires_enrollment:
            blockers.append('Enable enrollment requirements')
        if not content_ready(obj):
            blockers.append(f'Complete reviewed lesson publication ({self.published_lessons(obj)} published)'
                            if obj.lesson_count or obj.has_empty_module else 'Publish lessons or series videos')
        if obj.commerce_course_id and not eligible_enrollments().filter(course_id=obj.commerce_course_id, user__is_active=True).exists():
            blockers.append('Verify a learner enrollment')
        return '. '.join(blockers) + '.' if blockers else 'Ready for an enrolled learner smoke test.'

    def save_model(self, request, obj, form, change):
        if not change:
            obj.is_active = False
        super().save_model(request, obj, form, change)

    def has_publish_permission(self, request):
        return self.has_change_permission(request) and request.user.has_perm('learning.publish_concept')

    @admin.action(description='Publish complete courses', permissions=['publish'])
    def publish_complete_courses(self, request, queryset):
        for course in queryset:
            if not content_ready(course):
                self.message_user(request, f'{course.title}: every module must have published lessons and every lesson must be published, or a video-only course needs a published video.', messages.ERROR)
                continue
            course.is_active = True
            try:
                course.full_clean()
            except ValidationError as error:
                self.message_user(request, f'{course.title}: {"; ".join(error.messages)}', messages.ERROR)
                continue
            course.save(update_fields=['is_active'])
            self.log_change(request, course, 'Published reviewed course.')
            self.message_user(request, f'Published {course.title}.')

    @admin.action(description='Unpublish courses', permissions=['publish'])
    def unpublish_courses(self, request, queryset):
        for course in queryset.filter(is_active=True):
            course.is_active = False
            course.save(update_fields=['is_active'])
            self.log_change(request, course, 'Unpublished course.')


@admin.register(ResearchSource)
class ResearchSourceAdmin(admin.ModelAdmin):
    list_display = ('title', 'source_type', 'accessed_on')
    search_fields = ('title', 'url')
    list_filter = ('source_type',)


@admin.register(ClaimVerification)
class ClaimVerificationAdmin(admin.ModelAdmin):
    list_display = ('concept', 'status', 'edit_version', 'reviewed_by', 'reviewed_at')
    list_filter = ('status',)
    search_fields = ('claim', 'concept__title')
    filter_horizontal = ('sources',)

    def has_change_permission(self, request, obj=None):
        return request.user.has_perm('learning.publish_concept') and super().has_change_permission(request, obj)

    def has_add_permission(self, request):
        return request.user.has_perm('learning.publish_concept') and super().has_add_permission(request)


@admin.register(Progress)
class ProgressAdmin(admin.ModelAdmin):
    list_display = ('user', 'concept', 'version', 'best_score', 'updated_at')
    exclude = ('notes',)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


class ReadOnlyEvidenceAdmin(admin.ModelAdmin):
    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AssignmentSubmission)
class AssignmentSubmissionAdmin(ReadOnlyEvidenceAdmin):
    list_display = ('user', 'concept', 'concept_version', 'status', 'score', 'submitted_at')
    list_filter = ('status', 'concept')


@admin.register(AssignmentReview)
class AssignmentReviewAdmin(ReadOnlyEvidenceAdmin):
    list_display = ('submission', 'version', 'reviewer', 'score', 'created_at')


@admin.register(QuizAttempt)
class QuizAttemptAdmin(ReadOnlyEvidenceAdmin):
    list_display = ('user', 'concept', 'concept_version', 'score', 'created_at')

# Register the private doubts inbox after the common read-only evidence admin is defined.
from . import doubts_admin  # noqa: E402,F401
from . import banners_admin  # noqa: E402,F401
