from django.contrib import admin

from apps.accounts.models import CustomerAddress, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "username", "role", "is_staff", "is_superuser", "is_active", "date_joined")
    list_filter = ("role", "is_staff", "is_superuser", "is_active")
    search_fields = ("email", "username", "first_name", "last_name", "phone", "telegram")
    ordering = ("-date_joined",)


@admin.register(CustomerAddress)
class CustomerAddressAdmin(admin.ModelAdmin):
    list_display = ("full_name", "user", "city_province", "khan_district", "phone", "is_default")
    list_filter = ("city_province", "is_default")
    search_fields = ("full_name", "phone", "street_address", "user__email")
