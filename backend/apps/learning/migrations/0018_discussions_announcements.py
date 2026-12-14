from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import apps.learning.documents
import apps.learning.models
import django.utils.timezone


def backfill_discussions(apps, schema_editor):
    Doubt = apps.get_model('learning', 'LessonDoubt')
    alias = schema_editor.connection.alias
    for doubt in Doubt.objects.using(alias).filter(concept__isnull=False).select_related(
        'concept__chapter__module__course'
    ).iterator():
        course = doubt.concept.chapter.module.course
        Doubt.objects.using(alias).filter(pk=doubt.pk).update(kind='course_doubt', course_id=course.pk)


class Migration(migrations.Migration):
    dependencies = [
        ('learning', '0017_analytics_daily_metrics'),
        ('batches', '0003_batch_organization'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField('lessondoubt', 'kind', models.CharField(choices=[('community', 'Community discussion'), ('course_doubt', 'Course doubt')], db_index=True, default='community', max_length=16)),
        migrations.AddField('lessondoubt', 'category', models.CharField(choices=[('general', 'General learning'), ('python', 'Python'), ('java', 'Java'), ('javascript', 'JavaScript'), ('sql', 'SQL & databases'), ('data_science', 'Data science & ML'), ('ai_genai', 'AI & GenAI'), ('projects', 'Projects'), ('career', 'Career guidance'), ('interview', 'Interview preparation'), ('other', 'Other')], db_index=True, default='general', max_length=20)),
        migrations.AddField('lessondoubt', 'course', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='discussions', to='learning.learningcourse')),
        migrations.AddField('lessondoubt', 'accepted_message', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='accepted_for', to='learning.doubtmessage')),
        migrations.AddField('lessondoubt', 'is_closed', models.BooleanField(default=False)),
        migrations.AddField('lessondoubt', 'closed_at', models.DateTimeField(blank=True, null=True)),
        migrations.AddField('doubtmessage', 'parent', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='children', to='learning.doubtmessage')),
        migrations.AddField('doubtmessage', 'is_deleted', models.BooleanField(default=False)),
        migrations.CreateModel(name='DoubtMessageRevision', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('body', models.TextField(max_length=4000)), ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('editor', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
            ('message', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='edit_history', to='learning.doubtmessage')),
        ], options={'ordering': ['created_at', 'pk']}),
        migrations.CreateModel(name='DiscussionFollow', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('doubt', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='followers', to='learning.lessondoubt')),
            ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='discussion_follows', to=settings.AUTH_USER_MODEL)),
        ]),
        migrations.AddConstraint('discussionfollow', models.UniqueConstraint(fields=('doubt', 'user'), name='learning_discussion_follow_once')),
        migrations.AddIndex('discussionfollow', models.Index(fields=['user', 'created_at'], name='learning_dfollow_user_time')),
        migrations.CreateModel(name='DiscussionBookmark', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('doubt', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='bookmarks', to='learning.lessondoubt')),
            ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='discussion_bookmarks', to=settings.AUTH_USER_MODEL)),
        ]),
        migrations.AddConstraint('discussionbookmark', models.UniqueConstraint(fields=('doubt', 'user'), name='learning_discussion_bookmark_once')),
        migrations.CreateModel(name='DiscussionReport', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('reason', models.CharField(max_length=32)), ('details', models.CharField(blank=True, max_length=1000)),
            ('status', models.CharField(choices=[('pending', 'Pending review'), ('resolved', 'Resolved'), ('dismissed', 'Dismissed')], db_index=True, default='pending', max_length=12)),
            ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('reviewed_at', models.DateTimeField(blank=True, null=True)),
            ('doubt', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='reports', to='learning.lessondoubt')),
            ('reporter', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='discussion_reports', to=settings.AUTH_USER_MODEL)),
            ('reviewed_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
        ], options={'permissions': [('moderate_discussionreport', 'Can moderate learner discussion reports')]}),
        migrations.AddConstraint('discussionreport', models.UniqueConstraint(fields=('doubt', 'reporter'), name='learning_discussion_report_once')),
        migrations.AddIndex('discussionreport', models.Index(fields=['status', '-created_at'], name='learning_dreport_queue')),
        migrations.CreateModel(name='LearningAnnouncement', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('title', models.CharField(max_length=180)), ('body', models.TextField(max_length=12000)),
            ('audience', models.CharField(choices=[('all', 'All students'), ('course', 'Course'), ('batch', 'Batch')], default='all', max_length=8)),
            ('published_at', models.DateTimeField(blank=True, null=True)), ('expires_at', models.DateTimeField(blank=True, null=True)),
            ('is_pinned', models.BooleanField(default=False)), ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('updated_at', models.DateTimeField(auto_now=True)),
            ('author', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='learning_announcements', to=settings.AUTH_USER_MODEL)),
            ('batch', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='learning_announcements', to='batches.batch')),
            ('course', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='announcements', to='learning.learningcourse')),
        ], options={'ordering': ['-is_pinned', '-published_at', '-pk'], 'permissions': [('manage_learningannouncement', 'Can create and manage learning announcements')]}),
        migrations.AddConstraint('learningannouncement', models.CheckConstraint(condition=models.Q(models.Q(('audience', 'all'), ('batch__isnull', True), ('course__isnull', True)), models.Q(('audience', 'course'), ('batch__isnull', True), ('course__isnull', False)), models.Q(('audience', 'batch'), ('batch__isnull', False), ('course__isnull', True)), _connector='OR'), name='learning_announcement_audience_target')),
        migrations.AddIndex('learningannouncement', models.Index(fields=['published_at', 'expires_at'], name='learning_announce_live')),
        migrations.CreateModel(name='AnnouncementRead', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('read_at', models.DateTimeField(default=django.utils.timezone.now)),
            ('announcement', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='reads', to='learning.learningannouncement')),
            ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='announcement_reads', to=settings.AUTH_USER_MODEL)),
        ]),
        migrations.AddConstraint('announcementread', models.UniqueConstraint(fields=('announcement', 'user'), name='learning_announcement_read_once')),
        migrations.AddIndex('announcementread', models.Index(fields=['user', 'read_at'], name='learning_announce_user_read')),
        migrations.CreateModel(name='DiscussionAttachment', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('file', models.FileField(max_length=240, storage=apps.learning.documents.ReferenceStorage(), upload_to=apps.learning.models.discussion_attachment_path)),
            ('original_filename', models.CharField(max_length=255)), ('file_size', models.PositiveBigIntegerField()),
            ('content_type', models.CharField(max_length=100)), ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
            ('announcement', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='attachments', to='learning.learningannouncement')),
            ('message', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='attachments', to='learning.doubtmessage')),
            ('uploaded_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
        ]),
        migrations.AddConstraint('discussionattachment', models.CheckConstraint(condition=models.Q(models.Q(('announcement__isnull', True), ('message__isnull', False)), models.Q(('announcement__isnull', False), ('message__isnull', True)), _connector='OR'), name='learning_discussion_attachment_owner')),
        migrations.RemoveConstraint('learningnotification', 'learning_doubt_notice_once'),
        migrations.AlterField('learningnotification', 'kind', models.CharField(choices=[('new_doubt', 'New student doubt'), ('educator_reply', 'Educator replied'), ('student_follow_up', 'Student follow-up'), ('mention', 'Mentioned in discussion'), ('accepted_answer', 'Answer accepted'), ('new_announcement', 'New announcement')], max_length=32)),
        migrations.AlterField('learningnotification', 'doubt', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='learning.lessondoubt')),
        migrations.AlterField('learningnotification', 'message', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='learning.doubtmessage')),
        migrations.AddField('learningnotification', 'announcement', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='learning.learningannouncement')),
        migrations.AddConstraint('learningnotification', models.UniqueConstraint(condition=models.Q(('message__isnull', False)), fields=('recipient', 'message', 'kind'), name='learning_doubt_notice_kind_once')),
        migrations.AddConstraint('learningnotification', models.UniqueConstraint(condition=models.Q(('announcement__isnull', False)), fields=('recipient', 'announcement'), name='learning_announce_notice_once')),
        migrations.AddConstraint('learningnotification', models.CheckConstraint(condition=models.Q(models.Q(('announcement__isnull', False), ('doubt__isnull', True), ('message__isnull', True)), models.Q(('announcement__isnull', True), ('doubt__isnull', False), ('message__isnull', False)), _connector='OR'), name='learning_notification_target')),
        migrations.RunPython(backfill_discussions, migrations.RunPython.noop),
    ]
