from copy import deepcopy
import uuid
from pathlib import Path
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models, transaction
from django.utils import timezone
from .quality import PARTS, question_keys, validate_content
from .documents import ReferenceStorage, reference_path


def empty_content():
    return {part: {'blocks': []} for part in PARTS}


class LearningCourse(models.Model):
    commerce_course = models.OneToOneField(
        'courses.Course', on_delete=models.PROTECT, null=True, blank=True, related_name='learning_course',
    )
    requires_enrollment = models.BooleanField(default=False)
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=180)
    category = models.CharField(max_length=100)
    summary = models.TextField()
    cover_key = models.CharField(max_length=200, blank=True)
    cover_small_key = models.CharField(max_length=200, blank=True)
    level = models.CharField(max_length=16, default='beginner')
    effort_hours = models.PositiveSmallIntegerField(default=0)
    prerequisites = models.JSONField(default=list, blank=True)
    outcomes = models.JSONField(default=list, blank=True)
    skills = models.JSONField(default=list, blank=True)
    projects = models.JSONField(default=list, blank=True)
    sources = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    is_archived = models.BooleanField(default=False, db_index=True)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['position', 'title']

    def __str__(self):
        return self.title

    def clean(self):
        if self.requires_enrollment and not self.commerce_course_id:
            raise ValidationError({'commerce_course': 'Select a commerce course before restricting enrollment.'})


class Module(models.Model):
    number = models.PositiveSmallIntegerField(unique=True)
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=160)
    objectives = models.JSONField(default=list)
    course = models.ForeignKey(LearningCourse, null=True, blank=True, on_delete=models.PROTECT, related_name='modules')

    class Meta:
        ordering = ['number']

    def __str__(self):
        return f'{self.number:02d} · {self.title}'


class Chapter(models.Model):
    module = models.ForeignKey(Module, on_delete=models.PROTECT, related_name='chapters')
    title = models.CharField(max_length=200)
    position = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ['position', 'pk']
        constraints = [models.UniqueConstraint(fields=['module', 'position'], name='learning_chapter_position')]

    def __str__(self):
        return self.title


class Concept(models.Model):
    STATUS = [(s, s.replace('_', ' ').title()) for s in ('not_started', 'draft', 'in_review', 'approved', 'published')]
    chapter = models.ForeignKey(Chapter, on_delete=models.PROTECT, related_name='concepts')
    title = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True)
    position = models.PositiveSmallIntegerField()
    difficulty = models.CharField(max_length=16, choices=[(s, s.title()) for s in ('beginner', 'intermediate', 'advanced')], default='beginner')
    prerequisites = models.ManyToManyField('self', symmetrical=False, blank=True)
    outcomes = models.JSONField(default=list, blank=True)
    references = models.JSONField(default=list, blank=True)
    content = models.JSONField(default=empty_content)
    status = models.CharField(max_length=16, choices=STATUS, default='not_started')
    seo_description = models.CharField(max_length=300, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    code_verified = models.BooleanField(default=False, help_text='Reviewer has executed all code examples and checked expected outputs.')
    published = models.JSONField(default=dict, blank=True, editable=False)
    version = models.PositiveIntegerField(default=0, editable=False)
    edit_version = models.PositiveIntegerField(default=0, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['chapter__module__number', 'chapter__position', 'position', 'pk']
        permissions = [('publish_concept', 'Can approve and publish learning concepts')]

    def __str__(self):
        return self.title

    def clean(self):
        validate_content(self.content)
        if self.pk:
            original = type(self).objects.get(pk=self.pk)
            if original.version and original.slug != self.slug:
                raise ValidationError('Published URLs cannot be changed. Add an explicit redirect migration first.')
            if self.status == 'published' and self.content != original.content:
                self.status = 'draft'
            if self.content != original.content:
                self.code_verified = False
                self.reviewed_by = None
        if self.status == 'published' and not self.version:
            raise ValidationError('Use the reviewed publication action to publish.')

    @transaction.atomic
    def publish(self, reviewer, expected_edit_version=None):
        # Lock prevents two publication actions from reusing a version number.
        current = type(self).objects.select_for_update().get(pk=self.pk)
        if expected_edit_version is not None and current.edit_version != expected_edit_version:
            raise EditConflict('This lesson changed. Reload before publishing.')
        if not reviewer.is_active or not reviewer.is_staff:
            raise ValidationError('An active staff reviewer is required.')
        if current.status != 'approved' or not current.code_verified or not current.reviewed_by_id:
            raise ValidationError('Approve the lesson, record its reviewer and verify code before publication.')
        if not current.reviewed_by.is_active or not current.reviewed_by.is_staff:
            raise ValidationError('The recorded reviewer must be active staff.')
        validate_content(current.content, publishing=True)
        if current.chapter.module.course_id:
            claims = list(current.claims.prefetch_related('sources').select_related('reviewed_by'))
            if not claims or any(c.status != 'VERIFIED' or not c.evidence.strip() or not c.reviewed_at or not c.reviewed_by_id or not c.reviewed_by.is_active or not c.reviewed_by.is_staff or c.edit_version != current.edit_version or not c.sources.exists() for c in claims):
                raise ValidationError('Course lessons require current verified claims with sources, evidence and active staff reviewers before publication.')
        keys = question_keys(current.content)
        for published in type(self).objects.filter(version__gt=0).exclude(pk=current.pk).values_list('published', flat=True):
            if keys & question_keys(published.get('content', {})):
                raise ValidationError('Assessment questions duplicate another published concept. Write concept-specific questions.')
        if not current.references or not current.outcomes or not current.seo_description:
            raise ValidationError('References, learning outcomes and an SEO description are required.')
        snapshot = {k: deepcopy(getattr(current, k)) for k in ('title', 'content', 'difficulty', 'outcomes', 'references', 'seo_description')}
        snapshot['prerequisites'] = list(current.prerequisites.values_list('slug', flat=True))
        snapshot['verification'] = [{'claim': c.claim, 'status': c.status, 'evidence': c.evidence, 'disagreements': c.disagreements, 'reviewed_at': c.reviewed_at.isoformat(), 'sources': [{'title': s.title, 'url': s.url, 'type': s.source_type, 'accessed_on': s.accessed_on.isoformat(), 'published_on': s.publication_date.isoformat() if s.publication_date else None, 'section': s.relevant_section} for s in c.sources.all()]} for c in current.claims.filter(status='VERIFIED', edit_version=current.edit_version).prefetch_related('sources') if c.reviewed_at]
        from .editing import archive_current
        archive_current(current, reviewer, 'publish')
        current.version += 1
        current.published = snapshot
        current.status = 'published'
        changed = type(self).objects.filter(pk=current.pk, edit_version=current.edit_version).update(
            published=snapshot, version=current.version, status='published',
            edit_version=current.edit_version + 1, updated_at=timezone.now())
        if not changed:
            raise EditConflict('This lesson changed. Reload before publishing.')
        Revision.objects.create(concept=current, version=current.version, snapshot=snapshot, reviewer=reviewer)


def lesson_resource_path(instance, filename):
    suffix = Path(filename).suffix.lower()
    return f'learning-resources/{uuid.uuid4().hex}{suffix}'


class LessonResource(models.Model):
    """Private downloadable material attached to a reviewed lesson."""
    ALLOWED_EXTENSIONS = {'.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.csv', '.txt', '.md', '.json', '.zip', '.ipynb'}
    MAX_SIZE = 25 * 1024 * 1024

    concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='resources')
    title = models.CharField(max_length=180)
    file = models.FileField(storage=ReferenceStorage(), upload_to=lesson_resource_path)
    original_filename = models.CharField(max_length=255)
    file_size = models.PositiveBigIntegerField(default=0)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ['title', 'pk']

    def clean(self):
        super().clean()
        name = self.original_filename or getattr(self.file, 'name', '')
        if Path(name).suffix.lower() not in self.ALLOWED_EXTENSIONS:
            raise ValidationError({'file': 'Use a PDF, Office document, CSV, text, JSON, notebook or ZIP resource.'})
        size = getattr(self.file, 'size', self.file_size)
        if size > self.MAX_SIZE:
            raise ValidationError({'file': 'Lesson resources must be 25 MB or smaller.'})

    def __str__(self):
        return f'{self.concept.title}: {self.title}'


class Revision(models.Model):
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT, related_name='revisions')
    version = models.PositiveIntegerField()
    snapshot = models.JSONField()
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['concept', 'version'], name='learning_revision_version')]


class EditConflict(Exception):
    """An editor submitted a stale copy. No mutation should be committed."""


class DraftRevision(models.Model):
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT, related_name='draft_revisions')
    edit_version = models.PositiveIntegerField()
    snapshot = models.JSONField()
    editor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    reason = models.CharField(max_length=20)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-edit_version']
        constraints = [models.UniqueConstraint(fields=['concept', 'edit_version'], name='learning_draft_edit_version')]


class Progress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT)
    version = models.PositiveIntegerField(default=0)
    parts = models.JSONField(default=list)
    bookmark = models.BooleanField(default=False)
    bookmark_title = models.CharField(max_length=150, blank=True)
    bookmark_description = models.TextField(blank=True, max_length=2000)
    bookmark_is_starred = models.BooleanField(default=False)
    bookmark_revision_status = models.CharField(max_length=12, default='none', choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')])
    bookmark_deleted_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True, max_length=20000)
    best_score = models.PositiveSmallIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'concept'], name='learning_user_concept')]
        indexes = [models.Index(fields=['user', 'bookmark', 'bookmark_deleted_at'], name='learn_progress_bookmark')]


class QuizAttempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT)
    concept_version = models.PositiveIntegerField()
    answers = models.JSONField()
    score = models.PositiveSmallIntegerField()
    question_count = models.PositiveSmallIntegerField()
    correct_count = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at', '-pk']
        indexes = [models.Index(fields=['user', 'concept', '-created_at'])]
        constraints = [models.CheckConstraint(condition=models.Q(score__lte=100), name='learning_quiz_score_range')]


class AssignmentSubmission(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request_key = models.UUIDField()
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT)
    concept_version = models.PositiveIntegerField()
    assignment_snapshot = models.JSONField()
    response = models.TextField(max_length=50000)
    repository_url = models.URLField(max_length=500, blank=True)
    status = models.CharField(max_length=12, choices=[('submitted', 'Awaiting review'), ('reviewed', 'Reviewed')], default='submitted')
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    acceptance_confirmed = models.BooleanField(default=False)
    feedback = models.TextField(blank=True, max_length=20000)
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    review_version = models.PositiveIntegerField(default=0)
    submitted_at = models.DateTimeField(default=timezone.now)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-submitted_at', '-pk']
        default_permissions = ('view',)
        permissions = [('grade_assignmentsubmission', 'Can review and grade learning assignments')]
        constraints = [
            models.UniqueConstraint(fields=['user', 'request_key'], name='learning_submission_request'),
            models.UniqueConstraint(fields=['user', 'concept', 'concept_version'], condition=models.Q(status='submitted'), name='learning_one_pending_assignment'),
            models.CheckConstraint(condition=models.Q(score__isnull=True) | models.Q(score__lte=100), name='learning_assignment_score_range'),
            models.CheckConstraint(condition=(models.Q(status='submitted', score__isnull=True, reviewed_at__isnull=True, review_version=0, acceptance_confirmed=False) | models.Q(status='reviewed', score__isnull=False, reviewed_at__isnull=False, review_version__gte=1)), name='learning_submission_review_state'),
        ]


class AssignmentReview(models.Model):
    submission = models.ForeignKey(AssignmentSubmission, on_delete=models.CASCADE, related_name='reviews')
    version = models.PositiveIntegerField()
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    score = models.PositiveSmallIntegerField()
    acceptance_confirmed = models.BooleanField()
    feedback = models.TextField(max_length=20000)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-version']
        default_permissions = ('view',)
        constraints = [
            models.UniqueConstraint(fields=['submission', 'version'], name='learning_submission_review_version'),
            models.CheckConstraint(condition=models.Q(score__lte=100), name='learning_review_score_range'),
        ]


class ResearchSource(models.Model):
    title = models.CharField(max_length=250)
    url = models.URLField(max_length=1000)
    source_type = models.CharField(max_length=40, choices=[(v, v.replace('_', ' ').title()) for v in ('official_docs', 'paper', 'standard', 'university', 'book', 'engineering', 'community')])
    publication_date = models.DateField(null=True, blank=True)
    accessed_on = models.DateField(default=timezone.localdate)
    relevant_section = models.CharField(max_length=500, blank=True)
    license_notes = models.TextField(blank=True)

    def __str__(self):
        return self.title


class ClaimVerification(models.Model):
    STATES = [(v, v.replace('_', ' ')) for v in ('VERIFIED', 'PARTIALLY_VERIFIED', 'NEEDS_REVIEW', 'OUTDATED')]
    concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='claims')
    claim = models.TextField()
    sources = models.ManyToManyField(ResearchSource, blank=True)
    status = models.CharField(max_length=24, choices=STATES, default='NEEDS_REVIEW')
    disagreements = models.TextField(blank=True)
    evidence = models.TextField(blank=True, help_text='Record comparison, formula/code checks and version information.')
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    edit_version = models.PositiveIntegerField(default=0, help_text='Lesson edit version this review covers.')

    def clean(self):
        if self.status == 'VERIFIED' and (not self.evidence.strip() or not self.reviewed_by_id or not self.reviewed_at):
            raise ValidationError('Verified claims require evidence, reviewer and review date.')

    def __str__(self):
        return self.claim[:100]


class ReferenceDocument(models.Model):
    title = models.CharField(max_length=250)
    author = models.CharField(max_length=250, blank=True)
    file = models.FileField(storage=ReferenceStorage(), upload_to=reference_path)
    sha256 = models.CharField(max_length=64, unique=True)
    rights_confirmed = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    status = models.CharField(max_length=24, default='QUEUED', choices=[(s, s.replace('_', ' ')) for s in ('QUEUED', 'PROCESSING', 'EXTRACTED_NEEDS_REVIEW', 'OCR_REQUIRED', 'FAILED')])
    page_count = models.PositiveIntegerField(default=0)
    metadata = models.JSONField(default=dict, blank=True)
    toc = models.JSONField(default=list, blank=True)
    error = models.TextField(blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return self.title


class ReferencePage(models.Model):
    document = models.ForeignKey(ReferenceDocument, on_delete=models.CASCADE, related_name='pages')
    number = models.PositiveIntegerField()
    text = models.TextField(blank=True)
    status = models.CharField(max_length=24, default='NEEDS_REVIEW')
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ['number']
        constraints = [models.UniqueConstraint(fields=['document', 'number'], name='learning_reference_page')]


class ExtractedConcept(models.Model):
    document = models.ForeignKey(ReferenceDocument, on_delete=models.PROTECT, related_name='extracted_concepts')
    chapter = models.CharField(max_length=250, blank=True)
    page_number = models.PositiveIntegerField()
    concept = models.TextField()
    extraction_status = models.CharField(max_length=30, default='NEEDS_REVIEW')
    verification_status = models.CharField(max_length=24, choices=ClaimVerification.STATES, default='NEEDS_REVIEW')
    lesson = models.ForeignKey(Concept, null=True, blank=True, on_delete=models.SET_NULL)

    def clean(self):
        if self.document_id and (self.page_number < 1 or self.page_number > self.document.page_count):
            raise ValidationError('Use a page number present in the source document.')

    def __str__(self):
        return f'{self.document}: page {self.page_number}'


class VideoLesson(models.Model):
    """One video in a course's ordered series. Learners unlock each video by watching the one before it."""
    course = models.ForeignKey(LearningCourse, on_delete=models.PROTECT, related_name='videos')
    module = models.ForeignKey(Module, null=True, blank=True, on_delete=models.SET_NULL, related_name='videos')
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=180)
    summary = models.TextField(blank=True)
    youtube_id = models.CharField(max_length=11, validators=[RegexValidator(r'^[A-Za-z0-9_-]{11}$', 'Enter a YouTube video ID.')])
    duration_seconds = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    is_published = models.BooleanField(default=False)

    class Meta:
        ordering = ['course', 'position', 'pk']
        constraints = [models.UniqueConstraint(fields=['course', 'position'], name='learning_video_position')]

    def clean(self):
        if self.module_id and self.module.course_id != self.course_id:
            raise ValidationError({'module': 'Choose a module from this video course.'})

    def __str__(self):
        return f'{self.position} · {self.title}'


class VideoProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    video = models.ForeignKey(VideoLesson, on_delete=models.PROTECT, related_name='progress')
    # Furthest point reached by continuous playback. Seeking ahead does not advance it.
    watched_seconds = models.PositiveIntegerField(default=0)
    # Latest accepted playback position, including rewinds; independent of completion evidence.
    last_position = models.PositiveIntegerField(default=0)
    reported_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['user', 'video'], name='learning_user_video'),
            models.CheckConstraint(condition=models.Q(last_position__lte=models.F('watched_seconds')), name='learning_video_resume_watched'),
        ]


class VideoNote(models.Model):
    """A private timestamped note attached to an authorized video lesson."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='video_notes')
    video = models.ForeignKey(VideoLesson, null=True, blank=True, on_delete=models.CASCADE, related_name='notes')
    course = models.ForeignKey(LearningCourse, null=True, blank=True, on_delete=models.SET_NULL, related_name='notebook_notes')
    module = models.ForeignKey(Module, null=True, blank=True, on_delete=models.SET_NULL, related_name='notebook_notes')
    concept = models.ForeignKey(Concept, null=True, blank=True, on_delete=models.SET_NULL, related_name='notebook_notes')
    legacy_progress = models.OneToOneField(Progress, null=True, blank=True, on_delete=models.SET_NULL, related_name='notebook_note')
    discussion = models.ForeignKey('LessonDoubt', null=True, blank=True, on_delete=models.CASCADE, related_name='notebook_saves')
    timestamp_seconds = models.PositiveIntegerField(null=True, blank=True)
    title = models.CharField(max_length=180, default='Untitled note')
    content = models.TextField(max_length=20000)
    content_format = models.CharField(max_length=8, default='plain', choices=[('plain', 'Plain text'), ('html', 'Rich text')])
    is_starred = models.BooleanField(default=False)
    revision_status = models.CharField(max_length=12, default='none', choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')])
    document_version = models.PositiveIntegerField(default=1)
    client_key = models.UUIDField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at', '-pk']
        indexes = [
            models.Index(fields=['user', '-updated_at'], name='learning_vnote_user_recent'),
            models.Index(fields=['user', 'video', 'timestamp_seconds'], name='learning_vnote_video_time'),
            models.Index(fields=['user', 'deleted_at', '-updated_at'], name='learn_note_trash_recent'),
            models.Index(fields=['user', 'is_starred', 'revision_status'], name='learn_note_review_state'),
        ]
        constraints = [
            models.UniqueConstraint(fields=['user', 'client_key'], condition=models.Q(client_key__isnull=False), name='learn_note_client_key_uniq'),
            models.UniqueConstraint(fields=['user', 'discussion'], condition=models.Q(discussion__isnull=False), name='learn_note_discussion_once'),
            models.CheckConstraint(condition=models.Q(timestamp_seconds__isnull=True) | models.Q(video__isnull=False), name='learn_note_timestamp_has_video'),
        ]


class VideoBookmark(models.Model):
    """A private, uniquely-timestamped video bookmark for one learner."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='video_bookmarks')
    video = models.ForeignKey(VideoLesson, on_delete=models.CASCADE, related_name='saved_bookmarks')
    timestamp_seconds = models.PositiveIntegerField()
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, max_length=2000)
    is_starred = models.BooleanField(default=False)
    revision_status = models.CharField(max_length=12, default='none', choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')])
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['timestamp_seconds', 'pk']
        indexes = [
            models.Index(fields=['user', 'video', 'timestamp_seconds'], name='learning_vbmark_video_time'),
            models.Index(fields=['user', '-created_at'], name='learning_vbmark_user_recent'),
            models.Index(fields=['user', 'deleted_at', '-updated_at'], name='learn_vbookmark_trash'),
            models.Index(fields=['user', 'is_starred', 'revision_status'], name='learn_vbookmark_review'),
        ]
        constraints = [models.UniqueConstraint(fields=['user', 'video', 'timestamp_seconds'], name='learning_bookmark_timestamp_uniq')]


class VideoCourseCompletion(models.Model):
    """Records that a learner finished a series and links the certificate issued for it, so it is issued once."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    course = models.ForeignKey(LearningCourse, on_delete=models.PROTECT, related_name='video_completions')
    certificate = models.OneToOneField('certificates.Certificate', null=True, on_delete=models.SET_NULL, related_name='+')
    completed_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'course'], name='learning_video_completion')]


class LearningDay(models.Model):
    """One row per learner per local day with learning activity. Streaks and weekly goals are counted from these."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='learning_days')
    day = models.DateField()
    actions = models.PositiveIntegerField(default=1)
    study_seconds = models.PositiveIntegerField(default=0)
    lessons_completed = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['-day']
        constraints = [models.UniqueConstraint(fields=['user', 'day'], name='learning_day_once')]


DISCUSSION_CATEGORIES = (
    ('general', 'General learning'), ('python', 'Python'), ('java', 'Java'),
    ('javascript', 'JavaScript'), ('sql', 'SQL & databases'),
    ('data_science', 'Data science & ML'), ('ai_genai', 'AI & GenAI'),
    ('projects', 'Projects'), ('career', 'Career guidance'),
    ('interview', 'Interview preparation'), ('other', 'Other'),
)


class LessonDoubt(models.Model):
    """A private learner question tied to the published lesson they actually studied."""
    class Kind(models.TextChoices):
        COMMUNITY = 'community', 'Community discussion'
        COURSE_DOUBT = 'course_doubt', 'Course doubt'

    class Visibility(models.TextChoices):
        PRIVATE = 'private', 'Private'
        PUBLIC = 'public', 'Public discussion'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lesson_doubts')
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.COMMUNITY, db_index=True)
    category = models.CharField(max_length=20, choices=DISCUSSION_CATEGORIES, default='general', db_index=True)
    course = models.ForeignKey(LearningCourse, on_delete=models.PROTECT, related_name='discussions', null=True, blank=True)
    module = models.ForeignKey(Module, on_delete=models.PROTECT, related_name='discussions', null=True, blank=True)
    concept = models.ForeignKey(Concept, on_delete=models.PROTECT, related_name='doubts', null=True, blank=True)
    video = models.ForeignKey('VideoLesson', on_delete=models.PROTECT, related_name='discussions', null=True, blank=True)
    concept_version = models.PositiveIntegerField()
    lesson_title = models.CharField(max_length=180)
    title = models.CharField(max_length=180, blank=True)
    visibility = models.CharField(max_length=8, choices=Visibility.choices, default=Visibility.PRIVATE)
    request_key = models.UUIDField()
    question = models.TextField(max_length=2000)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    answer = models.TextField(max_length=4000, blank=True)
    answered_at = models.DateTimeField(null=True, blank=True)
    answered_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    reply_version = models.PositiveIntegerField(default=0, editable=False)
    accepted_message = models.ForeignKey('DoubtMessage', on_delete=models.SET_NULL, null=True, blank=True, related_name='accepted_for')
    is_closed = models.BooleanField(default=False)
    closed_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)
    deleted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                   related_name='deleted_learning_doubts')

    class Meta:
        ordering = ['-created_at', '-pk']
        permissions = [('answer_lessondoubt', 'Can answer learner doubts')]
        constraints = [
            models.UniqueConstraint(fields=['user', 'request_key'], name='learning_doubt_request_once'),
            models.CheckConstraint(condition=models.Q(concept_version__gte=1), name='learning_doubt_published_version'),
            models.CheckConstraint(
                condition=(models.Q(reply_version=0, answer='', answered_at__isnull=True)
                           | (models.Q(reply_version__gte=1, answered_at__isnull=False) & ~models.Q(answer=''))),
                name='learning_doubt_answer_state',
            ),
        ]

    def __str__(self):
        return f'{self.lesson_title}: {self.question[:60]}'


class DoubtReply(models.Model):
    """Append-only answer revisions; an edit never erases earlier educator guidance."""
    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='replies')
    message = models.ForeignKey('DoubtMessage', null=True, blank=True, on_delete=models.SET_NULL, related_name='revisions')
    version = models.PositiveIntegerField()
    answer = models.TextField(max_length=4000)
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ['version']
        constraints = [
            models.UniqueConstraint(fields=['doubt', 'version'], name='learning_doubt_reply_version'),
            models.CheckConstraint(condition=models.Q(version__gte=1), name='learning_doubt_reply_positive'),
        ]


class DoubtMessage(models.Model):
    """Chronological student and educator messages within a private or public lesson doubt."""
    class Kind(models.TextChoices):
        QUESTION = 'question', 'Student question'
        EDUCATOR_REPLY = 'educator_reply', 'Educator reply'
        FOLLOW_UP = 'follow_up', 'Student follow-up'
        EDUCATOR_RESPONSE = 'educator_response', 'Educator response'

    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='messages')
    # Nullable for migrated legacy answers whose original author was not recorded.
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='doubt_messages')
    kind = models.CharField(max_length=20, choices=Kind.choices)
    body = models.TextField(max_length=4000)
    is_pinned = models.BooleanField(default=False)
    parent = models.ForeignKey('self', on_delete=models.PROTECT, null=True, blank=True, related_name='children')
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at', 'pk']
        indexes = [models.Index(fields=['doubt', 'created_at', 'id'], name='learning_dmsg_thread_time')]


class DoubtMessageVote(models.Model):
    """One helpful vote per learner per visible educator message."""
    message = models.ForeignKey(DoubtMessage, on_delete=models.CASCADE, related_name='votes')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='doubt_message_votes')
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['message', 'user'], name='learning_doubt_vote_once')]
        indexes = [models.Index(fields=['user', 'created_at'], name='learning_dvote_user_time')]


class DoubtMessageRevision(models.Model):
    message = models.ForeignKey(DoubtMessage, on_delete=models.CASCADE, related_name='edit_history')
    editor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    body = models.TextField(max_length=4000)
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ['created_at', 'pk']


class DiscussionFollow(models.Model):
    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='followers')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='discussion_follows')
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['doubt', 'user'], name='learning_discussion_follow_once')]
        indexes = [models.Index(fields=['user', 'created_at'], name='learning_dfollow_user_time')]


class DiscussionBookmark(models.Model):
    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='bookmarks')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='discussion_bookmarks')
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['doubt', 'user'], name='learning_discussion_bookmark_once')]


class DiscussionReport(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending review'
        RESOLVED = 'resolved', 'Resolved'
        DISMISSED = 'dismissed', 'Dismissed'

    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='reports')
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='discussion_reports')
    reason = models.CharField(max_length=32)
    details = models.CharField(max_length=1000, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['doubt', 'reporter'], name='learning_discussion_report_once')]
        indexes = [models.Index(fields=['status', '-created_at'], name='learning_dreport_queue')]
        permissions = [('moderate_discussionreport', 'Can moderate learner discussion reports')]


def discussion_attachment_path(instance, filename):
    suffix = Path(filename).suffix.lower()
    return f'learning-discussions/{uuid.uuid4().hex}{suffix}'


class DiscussionAttachment(models.Model):
    message = models.ForeignKey(DoubtMessage, on_delete=models.CASCADE, related_name='attachments', null=True, blank=True)
    announcement = models.ForeignKey('LearningAnnouncement', on_delete=models.CASCADE, related_name='attachments', null=True, blank=True)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    file = models.FileField(storage=ReferenceStorage(), upload_to=discussion_attachment_path, max_length=240)
    original_filename = models.CharField(max_length=255)
    file_size = models.PositiveBigIntegerField()
    content_type = models.CharField(max_length=100)
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        constraints = [models.CheckConstraint(
            condition=(models.Q(message__isnull=False, announcement__isnull=True) |
                       models.Q(message__isnull=True, announcement__isnull=False)),
            name='learning_discussion_attachment_owner',
        )]


class LearningAnnouncement(models.Model):
    class Audience(models.TextChoices):
        ALL = 'all', 'All students'
        COURSE = 'course', 'Course'
        BATCH = 'batch', 'Batch'

    title = models.CharField(max_length=180)
    body = models.TextField(max_length=12000)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='learning_announcements')
    audience = models.CharField(max_length=8, choices=Audience.choices, default=Audience.ALL)
    course = models.ForeignKey(LearningCourse, on_delete=models.PROTECT, null=True, blank=True, related_name='announcements')
    batch = models.ForeignKey('batches.Batch', on_delete=models.PROTECT, null=True, blank=True, related_name='learning_announcements')
    published_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    is_pinned = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-published_at', '-pk']
        permissions = [('manage_learningannouncement', 'Can create and manage learning announcements')]
        constraints = [models.CheckConstraint(
            condition=(models.Q(audience='all', course__isnull=True, batch__isnull=True) |
                       models.Q(audience='course', course__isnull=False, batch__isnull=True) |
                       models.Q(audience='batch', course__isnull=True, batch__isnull=False)),
            name='learning_announcement_audience_target',
        )]
        indexes = [models.Index(fields=['published_at', 'expires_at'], name='learning_announce_live')]

    def clean(self):
        if self.expires_at and self.published_at and self.expires_at <= self.published_at:
            raise ValidationError({'expires_at': 'Expiry must be after publishing.'})


class AnnouncementRead(models.Model):
    announcement = models.ForeignKey(LearningAnnouncement, on_delete=models.CASCADE, related_name='reads')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='announcement_reads')
    read_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['announcement', 'user'], name='learning_announcement_read_once')]
        indexes = [models.Index(fields=['user', 'read_at'], name='learning_announce_user_read')]


class LearningNotification(models.Model):
    """An in-app notification for the LMS web doubt workflow."""
    class Kind(models.TextChoices):
        NEW_DOUBT = 'new_doubt', 'New student doubt'
        EDUCATOR_REPLY = 'educator_reply', 'Educator replied'
        STUDENT_FOLLOW_UP = 'student_follow_up', 'Student follow-up'
        MENTION = 'mention', 'Mentioned in discussion'
        ACCEPTED_ANSWER = 'accepted_answer', 'Answer accepted'
        NEW_ANNOUNCEMENT = 'new_announcement', 'New announcement'

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='learning_notifications')
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    doubt = models.ForeignKey(LessonDoubt, on_delete=models.CASCADE, related_name='notifications', null=True, blank=True)
    message = models.ForeignKey(DoubtMessage, on_delete=models.CASCADE, related_name='notifications', null=True, blank=True)
    announcement = models.ForeignKey(LearningAnnouncement, on_delete=models.CASCADE, null=True, blank=True, related_name='notifications')
    kind = models.CharField(max_length=32, choices=Kind.choices)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        constraints = [
            models.UniqueConstraint(fields=['recipient', 'message', 'kind'], condition=models.Q(message__isnull=False), name='learning_doubt_notice_kind_once'),
            models.UniqueConstraint(fields=['recipient', 'announcement'], condition=models.Q(announcement__isnull=False), name='learning_announce_notice_once'),
            models.CheckConstraint(
                condition=(models.Q(announcement__isnull=False, doubt__isnull=True, message__isnull=True) |
                           models.Q(announcement__isnull=True, doubt__isnull=False, message__isnull=False)),
                name='learning_notification_target',
            ),
        ]
        indexes = [models.Index(fields=['recipient', '-created_at'], name='learning_dnotice_inbox')]


LEARNING_BANNER_DESTINATIONS = ('catalog', 'practice', 'my_learning', 'projects', 'certificates', 'course')


class LearningBanner(models.Model):
    """An administrator-published photo promotion with an approved in-app destination."""
    headline = models.CharField(max_length=64)
    photo_url = models.URLField(max_length=1000, help_text='HTTPS URL of a photograph you are licensed to use.')
    photo_alt = models.CharField(max_length=160, help_text='Describe the photograph for learners using a screen reader.')
    destination = models.CharField(max_length=20, choices=[(key, key.replace('_', ' ').title()) for key in LEARNING_BANNER_DESTINATIONS], default='catalog')
    course = models.ForeignKey(LearningCourse, on_delete=models.PROTECT, null=True, blank=True, related_name='banners')
    is_published = models.BooleanField(default=False)
    display_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['display_order', 'pk']
        constraints = [
            models.CheckConstraint(condition=models.Q(destination__in=LEARNING_BANNER_DESTINATIONS), name='learning_banner_destination'),
            models.CheckConstraint(
                condition=models.Q(destination='course', course__isnull=False) | (~models.Q(destination='course') & models.Q(course__isnull=True)),
                name='learning_banner_course_target',
            ),
        ]

    def __str__(self):
        return self.headline

    def clean(self):
        from urllib.parse import urlsplit
        errors = {}
        self.headline = (self.headline or '').strip()
        self.photo_alt = (self.photo_alt or '').strip()
        if not self.headline:
            errors['headline'] = 'Add a short headline.'
        if not self.photo_alt:
            errors['photo_alt'] = 'Add a description of the photograph.'
        try:
            photo = urlsplit(self.photo_url)
            safe_photo = photo.scheme == 'https' and bool(photo.hostname) and not photo.username and not photo.password
        except ValueError:
            safe_photo = False
        if not safe_photo:
            errors['photo_url'] = 'Use an HTTPS photo URL without embedded credentials.'
        if self.destination == 'course':
            if not self.course_id:
                errors['course'] = 'Choose a course for this destination.'
            elif self.is_published and not LearningCourse.objects.filter(pk=self.course_id, is_active=True).exists():
                errors['course'] = 'Choose an active course before publishing.'
        elif self.course_id:
            errors['course'] = 'Only the course destination can select a course.'
        if errors:
            raise ValidationError(errors)
