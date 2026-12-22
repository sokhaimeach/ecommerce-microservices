from django.db import migrations, models


def backfill_staff_roles(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    User.objects.filter(
        models.Q(is_staff=True) | models.Q(is_superuser=True)
    ).update(role='staff')


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0002_unique_default_address'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='role',
            field=models.CharField(
                choices=[('customer', 'Customer'), ('rider', 'Rider'), ('staff', 'Staff')],
                db_index=True,
                default='customer',
                max_length=20,
            ),
        ),
        migrations.RunPython(backfill_staff_roles, migrations.RunPython.noop),
    ]
