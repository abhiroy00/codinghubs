from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('learning', '0019_unified_notebook')]

    operations = [
        migrations.AddField(
            model_name='lessondoubt', name='module',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT,
                                    related_name='discussions', to='learning.module'),
        ),
        migrations.AddField(
            model_name='lessondoubt', name='video',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT,
                                    related_name='discussions', to='learning.videolesson'),
        ),
        migrations.AddField(
            model_name='videonote', name='discussion',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE,
                                    related_name='notebook_saves', to='learning.lessondoubt'),
        ),
        migrations.AddConstraint(
            model_name='videonote',
            constraint=models.UniqueConstraint(condition=models.Q(('discussion__isnull', False)),
                                               fields=('user', 'discussion'), name='learn_note_discussion_once'),
        ),
    ]
