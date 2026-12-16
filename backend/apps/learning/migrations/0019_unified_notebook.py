from django.conf import settings
from django.db import migrations, models
from django.db.models import Q
import django.db.models.deletion
import django.utils.timezone


def copy_legacy_notes(apps, schema_editor):
    Progress = apps.get_model('learning', 'Progress')
    VideoNote = apps.get_model('learning', 'VideoNote')
    alias = schema_editor.connection.alias
    rows = Progress.objects.using(alias).filter(notes__gt='').select_related(
        'concept__chapter__module__course'
    ).iterator(chunk_size=500)
    for progress in rows:
        concept = progress.concept
        module = concept.chapter.module
        VideoNote.objects.using(alias).get_or_create(
            user_id=progress.user_id,
            legacy_progress_id=progress.pk,
            defaults={
                'video_id': None,
                'course_id': module.course_id,
                'module_id': module.pk,
                'concept_id': concept.pk,
                'timestamp_seconds': None,
                'title': concept.published.get('title') or concept.title,
                'content': progress.notes[:20000],
                'content_format': 'plain',
            },
        )


def guard_rollback_with_new_notes(apps, schema_editor):
    VideoNote = apps.get_model('learning', 'VideoNote')
    VideoBookmark = apps.get_model('learning', 'VideoBookmark')
    Progress = apps.get_model('learning', 'Progress')
    alias = schema_editor.connection.alias
    if VideoNote.objects.using(alias).filter(video__isnull=True, legacy_progress__isnull=True).exists():
        raise RuntimeError('Notebook contains personal, course or written-lesson notes. Export or migrate these records before reversing 0019_unified_notebook.')
    linked_notes = VideoNote.objects.using(alias).filter(video__isnull=True, legacy_progress__isnull=False).select_related('legacy_progress__concept')
    for note in linked_notes.iterator(chunk_size=500):
        concept = note.legacy_progress.concept
        expected_title = (concept.published or {}).get('title') or concept.title
        if (note.title != expected_title or note.content != note.legacy_progress.notes or note.content_format != 'plain'
                or note.document_version != 1 or note.is_starred or note.revision_status != 'none' or note.deleted_at):
            raise RuntimeError('Written-lesson notebook notes contain workspace-only edits or state. Export them before reversing 0019_unified_notebook.')
    video_notes = VideoNote.objects.using(alias).filter(video__isnull=False)
    if video_notes.filter(~Q(title='Untitled note') | Q(is_starred=True) | ~Q(revision_status='none') | Q(document_version__gt=1) | Q(content_format='html') | Q(client_key__isnull=False) | Q(deleted_at__isnull=False) | Q(course__isnull=False) | Q(module__isnull=False) | Q(concept__isnull=False)).exists():
        raise RuntimeError('Video notes contain Notebook-only metadata or edits. Export it before reversing 0019_unified_notebook.')
    if VideoBookmark.objects.using(alias).filter(Q(is_starred=True) | ~Q(revision_status='none') | Q(deleted_at__isnull=False)).exists():
        raise RuntimeError('Video bookmarks contain notebook-only state. Export it before reversing 0019_unified_notebook.')
    if Progress.objects.using(alias).filter(Q(bookmark_title__gt='') | Q(bookmark_description__gt='') | Q(bookmark_is_starred=True) | ~Q(bookmark_revision_status='none') | Q(bookmark_deleted_at__isnull=False)).exists():
        raise RuntimeError('Lesson bookmarks contain notebook-only state. Export it before reversing 0019_unified_notebook.')
    VideoNote.objects.using(alias).filter(video__isnull=True, legacy_progress__isnull=False).delete()


class Migration(migrations.Migration):
    dependencies = [
        ('learning', '0018_discussions_announcements'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField('progress', 'bookmark_title', models.CharField(blank=True, max_length=150)),
        migrations.AddField('progress', 'bookmark_description', models.TextField(blank=True, max_length=2000)),
        migrations.AddField('progress', 'bookmark_is_starred', models.BooleanField(default=False)),
        migrations.AddField('progress', 'bookmark_revision_status', models.CharField(choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')], default='none', max_length=12)),
        migrations.AddField('progress', 'bookmark_deleted_at', models.DateTimeField(blank=True, null=True)),
        migrations.AddIndex('progress', models.Index(fields=['user', 'bookmark', 'bookmark_deleted_at'], name='learn_progress_bookmark')),
        migrations.AlterField('videonote', 'video', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='notes', to='learning.videolesson')),
        migrations.AlterField('videonote', 'timestamp_seconds', models.PositiveIntegerField(blank=True, null=True)),
        migrations.AddField('videonote', 'course', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='notebook_notes', to='learning.learningcourse')),
        migrations.AddField('videonote', 'module', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='notebook_notes', to='learning.module')),
        migrations.AddField('videonote', 'concept', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='notebook_notes', to='learning.concept')),
        migrations.AddField('videonote', 'legacy_progress', models.OneToOneField(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='notebook_note', to='learning.progress')),
        migrations.AddField('videonote', 'title', models.CharField(default='Untitled note', max_length=180)),
        migrations.AddField('videonote', 'content_format', models.CharField(choices=[('plain', 'Plain text'), ('html', 'Rich text')], default='plain', max_length=8)),
        migrations.AddField('videonote', 'is_starred', models.BooleanField(default=False)),
        migrations.AddField('videonote', 'revision_status', models.CharField(choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')], default='none', max_length=12)),
        migrations.AddField('videonote', 'document_version', models.PositiveIntegerField(default=1)),
        migrations.AddField('videonote', 'client_key', models.UUIDField(blank=True, null=True)),
        migrations.AddField('videonote', 'deleted_at', models.DateTimeField(blank=True, null=True)),
        migrations.AddField('videobookmark', 'is_starred', models.BooleanField(default=False)),
        migrations.AddField('videobookmark', 'revision_status', models.CharField(choices=[('none', 'None'), ('to_revise', 'To revise'), ('revised', 'Revised')], default='none', max_length=12)),
        migrations.AddField('videobookmark', 'deleted_at', models.DateTimeField(blank=True, null=True)),
        migrations.AddIndex('videonote', models.Index(fields=['user', 'deleted_at', '-updated_at'], name='learn_note_trash_recent')),
        migrations.AddIndex('videonote', models.Index(fields=['user', 'is_starred', 'revision_status'], name='learn_note_review_state')),
        migrations.AddConstraint('videonote', models.UniqueConstraint(condition=models.Q(('client_key__isnull', False)), fields=('user', 'client_key'), name='learn_note_client_key_uniq')),
        migrations.AddConstraint('videonote', models.CheckConstraint(condition=models.Q(('timestamp_seconds__isnull', True), ('video__isnull', False), _connector='OR'), name='learn_note_timestamp_has_video')),
        migrations.AddIndex('videobookmark', models.Index(fields=['user', 'deleted_at', '-updated_at'], name='learn_vbookmark_trash')),
        migrations.AddIndex('videobookmark', models.Index(fields=['user', 'is_starred', 'revision_status'], name='learn_vbookmark_review')),
        migrations.RunPython(copy_legacy_notes, guard_rollback_with_new_notes),
    ]
