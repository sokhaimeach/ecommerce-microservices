from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.catalog.views import (
    AdminCategoryViewSet,
    AdminProductViewSet,
    CategoryListView,
    ProductViewSet,
)

router = DefaultRouter()
router.register(r"admin/categories", AdminCategoryViewSet, basename="admin-categories")
router.register(r"admin/products", AdminProductViewSet, basename="admin-products")
router.register(r"products", ProductViewSet, basename="products")

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="category-list"),
    path("", include(router.urls)),
]
