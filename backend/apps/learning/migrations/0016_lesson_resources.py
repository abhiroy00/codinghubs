import django.utils.timezone
from django.db import migrations, models
import django.db.models.deletion
import apps.learning.documents
import apps.learning.models


class Migration(migrations.Migration):
    dependencies = [('learning', '0015_community_doubt_questions')]

    operations = [
        migrations.CreateModel(
            name='LessonResource',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=180)),
                ('file', models.FileField(storage=apps.learning.documents.ReferenceStorage(), upload_to=apps.learning.models.lesson_resource_path)),
                ('original_filename', models.CharField(max_length=255)),
                ('file_size', models.PositiveBigIntegerField(default=0)),
                ('is_published', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(default=django.utils.timezone.now, editable=False)),
                ('concept', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='resources', to='learning.concept')),
            ],
            options={'ordering': ['title', 'pk']},
        ),
    ]
