
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('reviews', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='issue',
            name='file',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AddField(
            model_name='review',
            name='pr_url',
            field=models.URLField(blank=True, default=''),
        ),
        migrations.AddField(
            model_name='review',
            name='source',
            field=models.CharField(default='code', max_length=4),
        ),
        migrations.AlterField(
            model_name='review',
            name='code',
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name='review',
            name='language',
            field=models.CharField(blank=True, max_length=30),
        ),
    ]
