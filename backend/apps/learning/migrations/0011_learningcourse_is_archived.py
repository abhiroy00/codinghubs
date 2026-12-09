from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('learning', '0010_video_last_position'),
    ]

    operations = [
        migrations.AddField(
            model_name='learningcourse',
            name='is_archived',
            field=models.BooleanField(db_index=True, default=False),
        ),
    ]
