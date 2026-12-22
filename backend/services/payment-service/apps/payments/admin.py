from django.contrib import admin

from apps.payments.models import Payment, PaymentTransaction


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "order_number", "payment_method", "status", "amount_usd", "amount_khr", "created_at")
    list_filter = ("payment_method", "status")
    search_fields = ("order_number", "order_id", "transaction_reference", "khqr_md5")


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    list_display = ("payment", "action", "created_at")
    list_filter = ("action",)
