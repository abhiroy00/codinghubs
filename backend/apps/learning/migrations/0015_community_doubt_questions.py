from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('learning', '0014_doubt_discussion_threads')]

    operations = [
        migrations.AlterField(
            model_name='lessondoubt',
            name='concept',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT,
                                    related_name='doubts', to='learning.concept'),
        ),
    ]
