from django.db import migrations, models


def seed_covers(apps, schema_editor):
    from apps.learning.course_cover_assets import ensure_seed_cover
    Course = apps.get_model('learning', 'LearningCourse')
    for course in Course.objects.all().iterator():
        ensure_seed_cover(course)


class Migration(migrations.Migration):
    dependencies = [('learning', '0012_videolesson_module_videobookmark_videonote')]

    operations = [
        migrations.AddField(
            model_name='learningcourse',
            name='cover_key',
            field=models.CharField(blank=True, max_length=200),
        ),
        migrations.AddField(
            model_name='learningcourse',
            name='cover_small_key',
            field=models.CharField(blank=True, max_length=200),
        ),
        migrations.RunPython(seed_covers, migrations.RunPython.noop),
    ]
