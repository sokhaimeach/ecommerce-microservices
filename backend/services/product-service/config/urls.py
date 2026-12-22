"""Product Service URL Configuration."""

from django.contrib import admin
from django.db import connection
from django.urls import include, path
from django.utils import timezone
from drf_spectacular.views import SpectacularAPIView
from apps.catalog.views import InternalVariantQuoteView
from py_common.health import make_health_urlpatterns
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as exc:
            db_status = f"unhealthy: {exc}"

        return Response(
            {
                "service": "product-service",
                "status": "healthy" if db_status == "healthy" else "degraded",
                "database": db_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK if db_status == "healthy" else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", HealthCheckView.as_view(), name="health-check"),
    *make_health_urlpatterns("product-service"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("", include("django_prometheus.urls")),
    path("api/v1/catalog/", include("apps.catalog.urls")),
    path("internal/catalog/variants/quote/", InternalVariantQuoteView.as_view(), name="internal-variants-quote"),
    path("", include("apps.inventory.urls")),
]
