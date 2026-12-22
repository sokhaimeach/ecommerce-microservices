from django.contrib import admin

from apps.catalog.models import Category, Product, ProductImage, ProductVariant


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "department", "audience", "is_active", "sort_order")
    list_filter = ("department", "audience", "is_active")
    search_fields = ("name", "slug")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "category", "base_price", "is_active", "is_featured")
    list_filter = ("department", "audience", "is_active", "is_featured")
    search_fields = ("title", "slug")


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = ("sku", "product", "size", "color", "stock", "is_active")
    list_filter = ("size", "is_active")
    search_fields = ("sku", "product__title")


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = ("product", "variant", "is_primary", "sort_order")
    list_filter = ("is_primary",)
