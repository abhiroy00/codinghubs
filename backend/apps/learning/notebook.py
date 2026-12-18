"""Unified, private learner notebook API over existing learning records."""
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response

from apps.content.sanitize import plain_text, sanitize_html
from .access import accessible_courses, accessible_lesson
from .models import Concept, LearningCourse, Module, Progress, VideoBookmark, VideoNote
from .video_workspace import bookmark_payload, note_payload, unlocked_video_ids, video_for_user
from .views import PrivateLearningView


class NotebookNoteInput(serializers.Serializer):
    title = serializers.CharField(max_length=180, required=False, default='Untitled note', trim_whitespace=True)
    content = serializers.CharField(max_length=20000, allow_blank=True, required=False, trim_whitespace=False)
    content_format = serializers.ChoiceField(choices=('plain', 'html'), required=False, default='plain')
    is_starred = serializers.BooleanField(required=False)
    revision_status = serializers.ChoiceField(choices=('none', 'to_revise', 'revised'), required=False)
    course = serializers.SlugField(max_length=100, required=False, allow_blank=True)
    module = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    lesson = serializers.SlugField(max_length=200, required=False, allow_blank=True)
    video_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=86400, required=False, allow_null=True)
    discussion_id = serializers.UUIDField(required=False)
    client_key = serializers.UUIDField(required=False)

    def validate(self, attrs):
        if attrs.get('timestamp_seconds') is not None and attrs.get('video_id') is None:
            raise serializers.ValidationError({'timestamp_seconds': 'A timestamp must belong to a video note.'})
        if attrs.get('content_format') == 'html':
            attrs['content'] = sanitize_html(attrs.get('content', ''))
        return attrs


def _note_rows(user, request):
    rows = VideoNote.objects.filter(user=user).select_related(
        'video__course', 'video__module', 'course', 'module', 'concept__chapter__module__course', 'legacy_progress', 'discussion'
    )
    tab = request.query_params.get('tab', 'all')
    if tab != 'trash':
        rows = rows.filter(deleted_at__isnull=True)
    else:
        rows = rows.filter(deleted_at__isnull=False)
    if tab in ('bookmarks',):
        rows = rows.none()
    elif tab == 'starred':
        rows = rows.filter(is_starred=True)
    elif tab == 'revision':
        rows = rows.exclude(revision_status='none')
    elif tab not in ('all', 'notes', 'trash'):
        raise serializers.ValidationError({'tab': 'Choose a valid notebook tab.'})
    query = request.query_params.get('q', '').strip()[:100]
    if query:
        rows = rows.filter(Q(title__icontains=query) | Q(content__icontains=query))
    course = request.query_params.get('course', '').strip()[:100]
    if course:
        rows = rows.filter(Q(video__course__slug=course) | Q(course__slug=course) | Q(concept__chapter__module__course__slug=course))
    module = request.query_params.get('module', '').strip()
    if module:
        if not module.isdigit():
            raise serializers.ValidationError({'module': 'Choose a valid module.'})
        rows = rows.filter(Q(video__module_id=int(module)) | Q(module_id=int(module)) | Q(concept__chapter__module_id=int(module)))
    lesson = request.query_params.get('lesson', '').strip()
    if lesson:
        rows = rows.filter(Q(video_id=lesson) if lesson.isdigit() else Q(concept__slug=lesson))
    rows = rows.filter(
        Q(video_id__isnull=True) | Q(video_id__in=unlocked_video_ids(user)),
    ).filter(
        Q(course__isnull=True) | Q(course__in=LearningCourse.objects.filter(accessible_courses(user)))
    ).filter(
        Q(concept__isnull=True) | Q(concept__in=Concept.objects.filter(
            Q(chapter__module__course__isnull=True) | Q(chapter__module__course__in=LearningCourse.objects.filter(accessible_courses(user))),
            version__gt=0,
        ))
    )
    ordering = request.query_params.get('ordering', 'latest')
    if ordering not in ('latest', 'oldest', 'created', 'title'):
        raise serializers.ValidationError({'ordering': 'Choose latest, oldest, created or title.'})
    field = {'latest': '-updated_at', 'oldest': 'updated_at', 'created': '-created_at', 'title': 'title'}[ordering]
    return rows.order_by(field, 'pk' if not field.startswith('-') else '-pk')


def _bookmark_rows(user, request):
    tab = request.query_params.get('tab', 'all')
    rows = VideoBookmark.objects.filter(user=user).select_related('video__course', 'video__module')
    if tab == 'trash':
        rows = rows.filter(deleted_at__isnull=False)
    else:
        rows = rows.filter(deleted_at__isnull=True)
    if tab in ('starred',):
        rows = rows.filter(is_starred=True)
    elif tab == 'revision':
        rows = rows.exclude(revision_status='none')
    query = request.query_params.get('q', '').strip()[:100]
    if query:
        rows = rows.filter(Q(title__icontains=query) | Q(description__icontains=query) | Q(video__title__icontains=query))
    course = request.query_params.get('course', '').strip()[:100]
    if course:
        rows = rows.filter(video__course__slug=course)
    module = request.query_params.get('module', '').strip()
    if module:
        if not module.isdigit():
            raise serializers.ValidationError({'module': 'Choose a valid module.'})
        rows = rows.filter(video__module_id=int(module))
    lesson = request.query_params.get('lesson', '').strip()
    if lesson and lesson.isdigit():
        rows = rows.filter(video_id=int(lesson))
    ordering = request.query_params.get('ordering', 'latest')
    field = {'latest': '-updated_at', 'oldest': 'updated_at', 'created': '-created_at', 'title': 'title'}.get(ordering, '-updated_at')
    return rows.filter(video_id__in=unlocked_video_ids(user)).order_by(field, 'pk' if not field.startswith('-') else '-pk')


def _lesson_bookmarks(user, request):
    tab = request.query_params.get('tab', 'all')
    rows = Progress.objects.filter(user=user).filter(Q(bookmark=True) | Q(bookmark_deleted_at__isnull=False)).select_related('concept__chapter__module__course')
    rows = rows.filter(concept__version__gt=0).filter(
        Q(concept__chapter__module__course__isnull=True) | Q(concept__chapter__module__course__in=LearningCourse.objects.filter(accessible_courses(user)))
    )
    rows = rows.filter(bookmark_deleted_at__isnull=False) if tab == 'trash' else rows.filter(bookmark_deleted_at__isnull=True)
    if tab == 'starred':
        rows = rows.filter(bookmark_is_starred=True)
    elif tab == 'revision':
        rows = rows.exclude(bookmark_revision_status='none')
    query = request.query_params.get('q', '').strip()[:100]
    if query:
        rows = rows.filter(Q(concept__title__icontains=query) | Q(concept__published__title__icontains=query))
    course = request.query_params.get('course', '').strip()[:100]
    if course:
        rows = rows.filter(concept__chapter__module__course__slug=course)
    lesson = request.query_params.get('lesson', '').strip()
    if lesson:
        rows = rows.filter(concept__slug=lesson)
    ordering = request.query_params.get('ordering', 'latest')
    field = {'latest': '-updated_at', 'oldest': 'updated_at', 'created': '-updated_at', 'title': 'bookmark_title'}.get(ordering, '-updated_at')
    return rows.order_by(field, 'pk' if not field.startswith('-') else '-pk')


def _progress_bookmark_payload(row):
    concept = row.concept
    module = concept.chapter.module
    course = module.course
    return {
        'kind': 'lesson_bookmark', 'id': row.pk, 'title': row.bookmark_title or concept.published.get('title') or concept.title,
        'description': row.bookmark_description, 'content': '', 'content_format': 'plain', 'is_starred': row.bookmark_is_starred,
        'revision_status': row.bookmark_revision_status, 'document_version': int(row.updated_at.timestamp() * 1000000),
        'created_at': row.updated_at, 'updated_at': row.updated_at, 'deleted_at': row.bookmark_deleted_at,
        'course': None if course is None else {'slug': course.slug, 'title': course.title},
        'module': {'id': module.pk, 'number': module.number, 'title': module.title},
        'lesson': {'slug': concept.slug, 'title': concept.published.get('title') or concept.title},
        'video': None, 'timestamp_seconds': None,
        'source_url': f"/lms/learn/{course.slug if course else 'ai-engineering'}/{concept.slug}/",
    }


def _as_item(row):
    if isinstance(row, VideoNote):
        result = note_payload(row)
        result['source_url'] = (
            f"/lms/discussions?doubt={row.discussion_id}" if row.discussion_id else
            (f"/lms/videos/{row.video.course.slug}?episode={row.video_id}&t={row.timestamp_seconds or 0}"
            if row.video_id else
                (f"/lms/learn/{row.course.slug}/{row.concept.slug}/" if row.concept_id and row.course_id else None))
        )
        return result
    if isinstance(row, VideoBookmark):
        result = bookmark_payload(row)
        result['content'] = ''
        result['content_format'] = 'plain'
        result['source_url'] = f"/lms/videos/{row.video.course.slug}?episode={row.video_id}&t={row.timestamp_seconds}"
        return result
    return _progress_bookmark_payload(row)


class NotebookView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tab = request.query_params.get('tab', 'all')
        if tab not in ('all', 'notes', 'bookmarks', 'starred', 'revision', 'trash'):
            raise serializers.ValidationError({'tab': 'Choose a valid notebook tab.'})
        note_qs = _note_rows(request.user, request)
        video_bookmark_qs = VideoBookmark.objects.none()
        lesson_bookmark_qs = Progress.objects.none()
        if tab in ('all', 'bookmarks', 'starred', 'revision', 'trash'):
            video_bookmark_qs = _bookmark_rows(request.user, request)
            lesson_bookmark_qs = _lesson_bookmarks(request.user, request)
        try:
            page_number = int(request.query_params.get('page', '1'))
            page_size = int(request.query_params.get('page_size', '30'))
        except ValueError:
            raise serializers.ValidationError({'page': 'Use a valid page and page size.'})
        if not 1 <= page_number <= 100 or not 1 <= page_size <= 100:
            raise serializers.ValidationError({'page': 'Page must be 1–100 and page size 1–100.'})
        start = (page_number - 1) * page_size
        limit = start + page_size
        total = note_qs.count() + video_bookmark_qs.count() + lesson_bookmark_qs.count()
        rows = [_as_item(row) for row in [*note_qs[:limit], *video_bookmark_qs[:limit], *lesson_bookmark_qs[:limit]]]
        ordering = request.query_params.get('ordering', 'latest')
        if ordering == 'title':
            rows.sort(key=lambda item: item['title'].lower())
        elif ordering == 'oldest':
            rows.sort(key=lambda item: item['updated_at'])
        elif ordering == 'created':
            rows.sort(key=lambda item: item['created_at'], reverse=True)
        else:
            rows.sort(key=lambda item: item['updated_at'], reverse=True)
        page_rows = rows[start:start + page_size]
        query = request.query_params.copy()
        next_url = previous_url = None
        if start + page_size < total:
            query['page'] = str(page_number + 1)
            next_url = request.build_absolute_uri('?' + query.urlencode())
        if page_number > 1:
            query['page'] = str(page_number - 1)
            previous_url = request.build_absolute_uri('?' + query.urlencode())
        return Response({'count': total, 'next': next_url, 'previous': previous_url, 'results': page_rows})

    @transaction.atomic
    def post(self, request):
        serializer = NotebookNoteInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data.copy()
        user = request.user
        discussion_id = values.pop('discussion_id', None)
        if discussion_id:
            from .doubts import visible_doubt
            doubt = visible_doubt(user, discussion_id)
            existing_note = VideoNote.objects.filter(user=user, discussion=doubt).first()
            if existing_note and existing_note.deleted_at is None:
                return Response(_as_item(existing_note), status=200)
            accepted = doubt.messages.filter(pk=doubt.accepted_message_id, is_deleted=False).first() if doubt.accepted_message_id else None
            content = f"<h2>{doubt.title or doubt.question[:180]}</h2>{doubt.question}"
            if accepted:
                content += f"<h3>Accepted solution</h3>{accepted.body}"
            if existing_note:
                existing_note.deleted_at = None
                existing_note.content = content
                existing_note.save(update_fields=['deleted_at', 'content', 'updated_at'])
                return Response(_as_item(existing_note), status=200)
            note = VideoNote.objects.create(user=user, discussion=doubt, video=doubt.video, course=doubt.course,
                module=doubt.module or (doubt.concept.chapter.module if doubt.concept_id else None),
                concept=doubt.concept, title=doubt.title or doubt.question[:180], content=content,
                content_format='html')
            return Response(_as_item(note), status=201)
        client_key = values.pop('client_key', None)
        if client_key:
            existing = VideoNote.objects.filter(user=user, client_key=client_key).first()
            if existing:
                return Response(_as_item(existing), status=200)
        course_slug = values.pop('course', '')
        module_id = values.pop('module', None)
        lesson_slug = values.pop('lesson', '')
        video_id = values.pop('video_id', None)
        timestamp = values.pop('timestamp_seconds', None)
        course = get_object_or_404(LearningCourse.objects.filter(accessible_courses(user)), slug=course_slug) if course_slug else None
        module = get_object_or_404(Module, pk=module_id) if module_id else None
        concept = accessible_lesson(user, lesson_slug) if lesson_slug else None
        video = video_for_user(user, video_id) if video_id else None
        if module and module.course_id and not LearningCourse.objects.filter(accessible_courses(user), pk=module.course_id).exists():
            raise serializers.ValidationError({'module': 'Choose a module in a course available to your account.'})
        inferred_course = (module.course if module else (concept.chapter.module.course if concept else (video.course if video else None)))
        if concept and module and concept.chapter.module_id != module.pk:
            raise serializers.ValidationError({'module': 'Choose the module that contains the selected lesson.'})
        if video and module and video.module_id != module.pk:
            raise serializers.ValidationError({'module': 'Choose the module that contains the selected video.'})
        if course and inferred_course and course.pk != inferred_course.pk:
            raise serializers.ValidationError({'course': 'All note references must belong to the same course.'})
        if course and any(value is not None and value != course.pk for value in (
            module.course_id if module else None,
            concept.chapter.module.course_id if concept else None,
            video.course_id if video else None,
        )):
            raise serializers.ValidationError({'course': 'All note references must belong to the same course.'})
        if video and concept and concept.chapter.module.course_id != video.course_id:
            raise serializers.ValidationError({'lesson': 'The selected lesson and video belong to different courses.'})
        course = course or inferred_course
        if video and timestamp is not None and timestamp > video.duration_seconds:
            raise serializers.ValidationError({'timestamp_seconds': 'Timestamp must be within the video duration.'})
        content = values.pop('content', '')
        legacy_progress = None
        if concept:
            progress, _ = Progress.objects.get_or_create(user=user, concept=concept)
            legacy_progress = progress if not VideoNote.objects.filter(user=user, legacy_progress=progress).exists() else None
            if legacy_progress and progress.notes and not content:
                content = progress.notes
        try:
            with transaction.atomic():
                row = VideoNote.objects.create(user=user, course=course, module=module or (video.module if video else (concept.chapter.module if concept else None)), concept=concept, video=video,
                    legacy_progress=legacy_progress, timestamp_seconds=timestamp, client_key=client_key, content=content, **values)
        except IntegrityError:
            if not client_key:
                raise
            row = get_object_or_404(VideoNote.objects.filter(user=user, client_key=client_key))
        if legacy_progress:
            legacy_text = plain_text(row.content) if row.content_format == 'html' else row.content
            Progress.objects.filter(pk=legacy_progress.pk, user=user).update(notes=legacy_text, updated_at=timezone.now())
        return Response(_as_item(row), status=201)


class NotebookItemView(PrivateLearningView):
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self, request, kind, pk, *, include_trash=False):
        user = request.user
        if kind == 'note':
            rows = VideoNote.objects.filter(user=user).select_related('video__course', 'video__module', 'course', 'module', 'concept__chapter__module__course', 'legacy_progress')
            rows = rows.filter(Q(video_id__isnull=True) | Q(video_id__in=unlocked_video_ids(user)))
            rows = rows.filter(Q(course__isnull=True) | Q(course__in=LearningCourse.objects.filter(accessible_courses(user))))
            rows = rows.filter(Q(concept__isnull=True) | Q(concept__in=Concept.objects.filter(
                Q(chapter__module__course__isnull=True) | Q(chapter__module__course__in=LearningCourse.objects.filter(accessible_courses(user))), version__gt=0
            )))
            if not include_trash:
                rows = rows.filter(deleted_at__isnull=True)
            return get_object_or_404(rows, pk=pk)
        if kind == 'video_bookmark':
            rows = VideoBookmark.objects.filter(user=user, video_id__in=unlocked_video_ids(user)).select_related('video__course', 'video__module')
            if not include_trash:
                rows = rows.filter(deleted_at__isnull=True)
            return get_object_or_404(rows, pk=pk)
        if kind == 'lesson_bookmark':
            rows = Progress.objects.filter(user=user).filter(Q(bookmark=True) | Q(bookmark_deleted_at__isnull=False), concept__version__gt=0).select_related('concept__chapter__module__course')
            if not include_trash:
                rows = rows.filter(bookmark_deleted_at__isnull=True)
            return get_object_or_404(rows.filter(Q(concept__chapter__module__course__isnull=True) | Q(concept__chapter__module__course__in=LearningCourse.objects.filter(accessible_courses(user)))), pk=pk)
        raise serializers.ValidationError({'kind': 'Invalid notebook item type.'})

    def get(self, request, kind, pk):
        return Response(_as_item(self.get_object(request, kind, pk, include_trash=request.query_params.get('trash') == '1')))

    @transaction.atomic
    def patch(self, request, kind, pk):
        row = self.get_object(request, kind, pk)
        expected = request.data.get('document_version')
        current_version = row.document_version if kind == 'note' else int(row.updated_at.timestamp() * 1000000)
        if expected is not None and expected != current_version:
            return Response({'detail': 'This item changed elsewhere. Reload it before saving.', 'document_version': current_version}, status=409)
        if kind == 'note':
            data = NotebookNoteInput(data=request.data, partial=True)
            data.is_valid(raise_exception=True)
            values = data.validated_data
            for field in ('title', 'content', 'content_format', 'is_starred', 'revision_status'):
                if field in values:
                    setattr(row, field, values[field])
            row.document_version += 1
            row.save()
            if row.legacy_progress_id is not None and 'content' in values:
                legacy_text = plain_text(row.content) if row.content_format == 'html' else row.content
                Progress.objects.filter(pk=row.legacy_progress_id, user=request.user).update(notes=legacy_text, updated_at=timezone.now())
            return Response(_as_item(row))
        title = request.data.get('title')
        description = request.data.get('description')
        starred = request.data.get('is_starred')
        revision = request.data.get('revision_status')
        update_fields = ['updated_at']
        if title is not None:
            title = serializers.CharField(max_length=150, trim_whitespace=True).run_validation(title)
            if kind == 'lesson_bookmark':
                row.bookmark_title = title
                update_fields.append('bookmark_title')
            else:
                row.title = title
                update_fields.append('title')
        if description is not None:
            description = serializers.CharField(max_length=2000, allow_blank=True, trim_whitespace=True).run_validation(description)
            if kind == 'lesson_bookmark':
                row.bookmark_description = description
                update_fields.append('bookmark_description')
            else:
                row.description = description
                update_fields.append('description')
        if starred is not None:
            starred = serializers.BooleanField().run_validation(starred)
            if kind == 'lesson_bookmark':
                row.bookmark_is_starred = starred
                update_fields.append('bookmark_is_starred')
            else:
                row.is_starred = starred
                update_fields.append('is_starred')
        if revision is not None:
            revision = serializers.ChoiceField(choices=('none', 'to_revise', 'revised')).run_validation(revision)
            if kind == 'lesson_bookmark':
                row.bookmark_revision_status = revision
                update_fields.append('bookmark_revision_status')
            else:
                row.revision_status = revision
                update_fields.append('revision_status')
        row.save(update_fields=list(dict.fromkeys(update_fields)))
        return Response(_as_item(row))

    def delete(self, request, kind, pk):
        row = self.get_object(request, kind, pk)
        if kind == 'lesson_bookmark':
            row.bookmark = False
            row.bookmark_deleted_at = timezone.now()
            row.save(update_fields=['bookmark', 'bookmark_deleted_at', 'updated_at'])
        else:
            row.deleted_at = timezone.now()
            row.save(update_fields=['deleted_at', 'updated_at'])
        return Response(status=204)

    def post(self, request, kind, pk):
        if request.data.get('action') != 'restore':
            raise serializers.ValidationError({'action': 'Choose restore.'})
        row = self.get_object(request, kind, pk, include_trash=True)
        if kind == 'lesson_bookmark':
            row.bookmark = True
            row.bookmark_deleted_at = None
            row.save(update_fields=['bookmark', 'bookmark_deleted_at', 'updated_at'])
        else:
            row.deleted_at = None
            row.save(update_fields=['deleted_at', 'updated_at'])
        return Response(_as_item(row))
