import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0003_alter_order_guest_access_token_deliveryshipment_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="Courier",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("user_id", models.IntegerField(blank=True, db_index=True, null=True)),
                ("name", models.CharField(max_length=120)),
                ("phone", models.CharField(max_length=40)),
                ("vehicle_type", models.CharField(default="Motorbike", max_length=60)),
                ("plate_number", models.CharField(blank=True, max_length=40)),
                ("zone", models.CharField(default="Phnom Penh", max_length=100)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("AVAILABLE", "Available"),
                            ("ON_DELIVERY", "On Delivery"),
                            ("OFF_DUTY", "Off Duty"),
                        ],
                        db_index=True,
                        default="AVAILABLE",
                        max_length=20,
                    ),
                ),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("current_lat", models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
                ("current_lng", models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
            ],
            options={
                "verbose_name": "Courier",
                "verbose_name_plural": "Couriers",
                "ordering": ["name"],
            },
        ),
        migrations.AddField(
            model_name="order",
            name="payment_method",
            field=models.CharField(
                choices=[("KHQR", "Bakong KHQR"), ("COD", "Cash on Delivery")],
                db_index=True,
                default="KHQR",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="deliveryshipment",
            name="courier",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="shipments",
                to="orders.courier",
            ),
        ),
    ]
