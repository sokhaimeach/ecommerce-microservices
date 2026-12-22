from django.contrib import admin

from apps.inventory.models import StockMovement, StockReservation, StockReservationItem


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("variant", "movement_type", "quantity_change", "balance_after", "reference_id", "created_at")
    list_filter = ("movement_type",)
    search_fields = ("variant__sku", "reference_id")


@admin.register(StockReservation)
class StockReservationAdmin(admin.ModelAdmin):
    list_display = ("id", "order_id", "status", "expires_at", "created_at")
    list_filter = ("status",)
    search_fields = ("order_id",)


@admin.register(StockReservationItem)
class StockReservationItemAdmin(admin.ModelAdmin):
    list_display = ("reservation", "variant", "quantity")
