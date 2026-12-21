from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="customeraddress",
            constraint=models.UniqueConstraint(
                condition=models.Q(("is_default", True), ("user__isnull", False)),
                fields=("user",),
                name="unique_default_address_per_user",
            ),
        ),
    ]
