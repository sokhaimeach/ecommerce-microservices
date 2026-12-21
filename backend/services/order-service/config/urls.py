"""Order Service URL Configuration."""

from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView
from py_common.health import make_health_urlpatterns

urlpatterns = [
    path("admin/", admin.site.urls),
    *make_health_urlpatterns("order-service"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("", include("django_prometheus.urls")),
    path("", include("apps.orders.urls")),
    path("", include("apps.cart.urls")),
]
