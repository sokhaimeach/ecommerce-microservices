from django.db import IntegrityError, connection
from django.utils import timezone
from py_common.auth import StatelessJWTAuthentication
from py_common.permissions import IsInternalService
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Notification
from apps.notifications.serializers import (
    NotificationInputSerializer,
    NotificationSerializer,
)
from apps.notifications.tasks import (
    send_email_notification,
    send_telegram_notification,
)


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as e:
            db_status = f"unhealthy: {str(e)}"

        return Response(
            {
                "service": "notification-service",
                "status": "healthy" if db_status == "healthy" else "degraded",
                "database": db_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK if db_status == "healthy" else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class CreateNotificationView(APIView):
    """Internal S2S endpoint to enqueue an idempotent EMAIL or TELEGRAM notification."""

    permission_classes = [IsInternalService]

    def post(self, request):
        serializer = NotificationInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        raw_key = data.get("idempotency_key")
        idempotency_key = raw_key.strip() if isinstance(raw_key, str) and raw_key.strip() else None

        if idempotency_key:
            existing = Notification.objects.filter(idempotency_key=idempotency_key).first()
            if existing:
                return Response(NotificationSerializer(existing).data, status=status.HTTP_200_OK)

        try:
            notification = Notification.objects.create(
                user_id=data.get("user_id"),
                order_id=data.get("order_id"),
                idempotency_key=idempotency_key,
                channel=data.get("channel", "TELEGRAM"),
                recipient=data["recipient"],
                subject=data.get("subject", ""),
                message=data["message"],
                status="PENDING",
            )
        except IntegrityError:
            if idempotency_key:
                existing = Notification.objects.get(idempotency_key=idempotency_key)
                return Response(NotificationSerializer(existing).data, status=status.HTTP_200_OK)
            raise

        if notification.channel == "EMAIL":
            send_email_notification.delay(str(notification.id))
        else:
            send_telegram_notification.delay(str(notification.id))

        notification.refresh_from_db()
        return Response(NotificationSerializer(notification).data, status=status.HTTP_201_CREATED)


def _scoped_notification_queryset(request):
    """Restrict notifications to the authenticated owner unless the caller is staff/superuser."""
    user = request.user
    if getattr(user, "is_staff", False) or getattr(user, "is_superuser", False):
        return Notification.objects.all()
    return Notification.objects.filter(user_id=user.id)


class NotificationListView(generics.ListAPIView):
    """List notifications strictly scoped to authenticated owner or staff (401 if anonymous)."""

    authentication_classes = [StatelessJWTAuthentication]
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        qs = _scoped_notification_queryset(self.request)
        user = self.request.user
        is_staff = getattr(user, "is_staff", False) or getattr(user, "is_superuser", False)

        user_id = self.request.query_params.get("user_id")
        if user_id and is_staff:
            qs = qs.filter(user_id=user_id)
        order_id = self.request.query_params.get("order_id")
        if order_id:
            qs = qs.filter(order_id=order_id)
        return qs


class NotificationDetailView(generics.RetrieveAPIView):
    """Retrieve a single notification strictly scoped to owner or staff (401 if anonymous)."""

    authentication_classes = [StatelessJWTAuthentication]
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = NotificationSerializer
    lookup_field = "id"

    def get_queryset(self):
        return _scoped_notification_queryset(self.request)
