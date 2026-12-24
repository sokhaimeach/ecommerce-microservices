import uuid
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class UUIDModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    class Meta:
        abstract = True


class OutboxEvent(TimeStampedModel, UUIDModel):
    """Transactional Outbox table for durable asynchronous event delivery."""

    STATUS_CHOICES = (
        ("PENDING", "Pending"),
        ("PUBLISHED", "Published"),
        ("DEAD_LETTER", "Dead Letter"),
    )

    event_type = models.CharField(max_length=100, db_index=True)
    aggregate_id = models.CharField(max_length=120, db_index=True)
    payload = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING", db_index=True)
    retry_count = models.PositiveIntegerField(default=0)
    last_error = models.TextField(blank=True, default="")
    next_retry_at = models.DateTimeField(default=timezone.now)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Outbox Event"
        verbose_name_plural = "Outbox Events"
        ordering = ["created_at"]
        indexes = [
            models.Index(
                fields=["next_retry_at"],
                condition=models.Q(status="PENDING"),
                name="order_outbox_pending_retry_idx",
            ),
            models.Index(fields=["event_type", "aggregate_id"]),
        ]

    def __str__(self):
        return f"{self.event_type} ({self.aggregate_id}) [{self.status}]"
