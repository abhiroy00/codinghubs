from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
from django.utils import timezone


def backfill_threads(apps, schema_editor):
    Doubt = apps.get_model('learning', 'LessonDoubt')
    Message = apps.get_model('learning', 'DoubtMessage')
    Reply = apps.get_model('learning', 'DoubtReply')
    alias = schema_editor.connection.alias
    for doubt in Doubt.objects.using(alias).all().iterator():
        doubt.title = (doubt.question or '')[:180]
        doubt.visibility = 'private'
        doubt.save(update_fields=['title', 'visibility'], using=alias)
        Message.objects.using(alias).create(
            doubt_id=doubt.pk, author_id=doubt.user_id, kind='question', body=doubt.question,
            created_at=doubt.created_at, updated_at=doubt.created_at,
        )
        if doubt.answer:
            answer_message = Message.objects.using(alias).create(
                doubt_id=doubt.pk, author_id=doubt.answered_by_id, kind='educator_reply', body=doubt.answer,
                created_at=doubt.answered_at or doubt.created_at, updated_at=doubt.answered_at or doubt.created_at,
            )
            revisions = list(Reply.objects.using(alias).filter(doubt_id=doubt.pk).order_by('version'))
            if not revisions and doubt.reply_version:
                revisions = [Reply.objects.using(alias).create(
                    doubt_id=doubt.pk, message_id=answer_message.pk, version=doubt.reply_version,
                    answer=doubt.answer, reviewer_id=doubt.answered_by_id,
                    created_at=doubt.answered_at or doubt.created_at,
                )]
            Reply.objects.using(alias).filter(doubt_id=doubt.pk, message__isnull=True).update(message_id=answer_message.pk)


class Migration(migrations.Migration):
    dependencies = [
        ('learning', '0013_learningcourse_cover'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField('lessondoubt', 'title', models.CharField(blank=True, max_length=180)),
        migrations.AddField('lessondoubt', 'visibility', models.CharField(choices=[('private', 'Private'), ('public', 'Public discussion')], default='private', max_length=8)),
        migrations.CreateModel(
            name='DoubtMessage',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('question', 'Student question'), ('educator_reply', 'Educator reply'), ('follow_up', 'Student follow-up'), ('educator_response', 'Educator response')], max_length=20)),
                ('body', models.TextField(max_length=4000)),
                ('is_pinned', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(default=timezone.now, editable=False)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('author', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='doubt_messages', to=settings.AUTH_USER_MODEL)),
                ('doubt', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='messages', to='learning.lessondoubt')),
            ],
            options={'ordering': ['created_at', 'pk']},
        ),
        migrations.AddIndex('doubtmessage', models.Index(fields=['doubt', 'created_at', 'id'], name='learning_dmsg_thread_time')),
        migrations.AddField('doubtreply', 'message', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='revisions', to='learning.doubtmessage')),
        migrations.CreateModel(
            name='DoubtMessageVote',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('created_at', models.DateTimeField(default=timezone.now, editable=False)),
                ('message', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='votes', to='learning.doubtmessage')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='doubt_message_votes', to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.AddConstraint('doubtmessagevote', models.UniqueConstraint(fields=('message', 'user'), name='learning_doubt_vote_once')),
        migrations.AddIndex('doubtmessagevote', models.Index(fields=['user', 'created_at'], name='learning_dvote_user_time')),
        migrations.CreateModel(
            name='LearningNotification',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('new_doubt', 'New student doubt'), ('educator_reply', 'Educator replied'), ('student_follow_up', 'Student follow-up')], max_length=24)),
                ('created_at', models.DateTimeField(default=timezone.now, editable=False)),
                ('read_at', models.DateTimeField(blank=True, null=True)),
                ('actor', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
                ('doubt', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='learning.lessondoubt')),
                ('message', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='learning.doubtmessage')),
                ('recipient', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='learning_notifications', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-created_at', '-pk']},
        ),
        migrations.AddConstraint('learningnotification', models.UniqueConstraint(fields=('recipient', 'message'), name='learning_doubt_notice_once')),
        migrations.AddIndex('learningnotification', models.Index(fields=['recipient', '-created_at'], name='learning_dnotice_inbox')),
        migrations.RunPython(backfill_threads, migrations.RunPython.noop),
    ]
