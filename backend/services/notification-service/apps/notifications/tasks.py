"""Idempotent Celery 5 workers for SMTP Email and Telegram Bot delivery (queue: notifications)."""

from __future__ import annotations

import logging
import random

import requests
from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.utils import timezone
from django.utils.html import escape

from apps.notifications.models import Notification
from apps.notifications.templates import render_transactional_email

logger = logging.getLogger(__name__)

# Backoff schedule matching BACKEND_ARCHITECTURE.md: 10s -> 30s -> 90s -> 270s -> 600s
RETRY_BACKOFF_SECONDS = (10, 30, 90, 270, 600)
MAX_NOTIFICATION_RETRIES = 5


def _retry_countdown(retry_index: int) -> int:
    base = RETRY_BACKOFF_SECONDS[min(retry_index, len(RETRY_BACKOFF_SECONDS) - 1)]
    jitter = random.randint(0, max(1, int(base * 0.1)))
    return base + jitter


@shared_task(
    name="apps.notifications.tasks.send_email_notification",
    bind=True,
    acks_late=True,
    max_retries=MAX_NOTIFICATION_RETRIES,
)
def send_email_notification(self, notification_id: str) -> dict:
    """
    Idempotently send a branded HTML + plain-text transactional email via SMTP.
    Acquires row lock to prevent duplicate sends across concurrent retries.
    """
    with transaction.atomic():
        notification = Notification.objects.select_for_update().filter(id=notification_id).first()
        if notification is None:
            return {"status": "NOT_FOUND", "notification_id": str(notification_id)}
        if notification.status == "SENT":
            return {"status": "ALREADY_SENT", "notification_id": str(notification.id)}

        recipient = notification.recipient
        subject = notification.subject or "CLOTHES Atelier Notification"
        message = notification.message
        order_id = str(notification.order_id) if notification.order_id else None

    text_body, html_body = render_transactional_email(
        subject=subject,
        message=message,
        order_id=order_id,
    )
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "CLOTHES Atelier <no-reply@clothes.ec>")

    try:
        email = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[recipient],
        )
        email.attach_alternative(html_body, "text/html")
        email.send(fail_silently=False)
    except Exception as exc:
        retries_used = getattr(self.request, "retries", 0)
        exhausted = retries_used >= self.max_retries
        with transaction.atomic():
            locked = Notification.objects.select_for_update().get(id=notification_id)
            if locked.status == "SENT":
                return {"status": "ALREADY_SENT", "notification_id": str(locked.id)}
            locked.retry_count += 1
            locked.error_message = str(exc)[:1000]
            if exhausted:
                locked.status = "FAILED"
            locked.save(update_fields=["status", "retry_count", "error_message", "updated_at"])

        if not exhausted:
            if getattr(self.request, "is_eager", False):
                return self.apply(args=[notification_id], retries=retries_used + 1).result
            raise self.retry(exc=exc, countdown=_retry_countdown(retries_used))
        return {"status": "FAILED", "notification_id": str(notification_id), "error": str(exc)}

    with transaction.atomic():
        locked = Notification.objects.select_for_update().get(id=notification_id)
        locked.status = "SENT"
        locked.sent_at = timezone.now()
        locked.error_message = ""
        locked.save(update_fields=["status", "sent_at", "error_message", "updated_at"])

    return {"status": "SENT", "notification_id": str(notification_id)}


@shared_task(
    name="apps.notifications.tasks.send_telegram_notification",
    bind=True,
    acks_late=True,
    max_retries=MAX_NOTIFICATION_RETRIES,
)
def send_telegram_notification(self, notification_id: str) -> dict:
    """
    Idempotently dispatch a Telegram Bot API alert with exponential backoff retries.
    """
    with transaction.atomic():
        notification = Notification.objects.select_for_update().filter(id=notification_id).first()
        if notification is None:
            return {"status": "NOT_FOUND", "notification_id": str(notification_id)}
        if notification.status == "SENT":
            return {"status": "ALREADY_SENT", "notification_id": str(notification.id)}

        recipient = (notification.recipient or "").strip()
        subject = (notification.subject or "").strip()
        message = notification.message

    bot_token = str(getattr(settings, "TELEGRAM_BOT_TOKEN", "") or "").strip()
    default_chat_id = str(getattr(settings, "TELEGRAM_CHAT_ID", "") or "").strip()
    chat_id = recipient if (recipient.startswith("@") or recipient.lstrip("-").isdigit()) else default_chat_id

    if not bot_token or not chat_id:
        err = "TELEGRAM_BOT_TOKEN or target chat_id is not configured."
        with transaction.atomic():
            locked = Notification.objects.select_for_update().get(id=notification_id)
            locked.status = "FAILED"
            locked.error_message = err
            locked.save(update_fields=["status", "error_message", "updated_at"])
        return {"status": "FAILED", "notification_id": str(notification_id), "error": err}

    base_url = str(getattr(settings, "TELEGRAM_API_BASE_URL", "https://api.telegram.org")).rstrip("/")
    url = f"{base_url}/bot{bot_token}/sendMessage"
    formatted_text = (
        f"<b>{escape(subject)}</b>\n{escape(message)}" if subject else escape(message)
    )

    try:
        response = requests.post(
            url,
            json={"chat_id": chat_id, "text": formatted_text, "parse_mode": "HTML"},
            timeout=8,
        )
        if response.status_code != 200:
            raise RuntimeError(f"Telegram API returned HTTP {response.status_code}: {response.text[:200]}")
        body = response.json()
        if not body.get("ok"):
            raise RuntimeError(f"Telegram API error: {body.get('description', 'unknown error')}")
    except Exception as exc:
        retries_used = getattr(self.request, "retries", 0)
        exhausted = retries_used >= self.max_retries
        with transaction.atomic():
            locked = Notification.objects.select_for_update().get(id=notification_id)
            if locked.status == "SENT":
                return {"status": "ALREADY_SENT", "notification_id": str(locked.id)}
            locked.retry_count += 1
            locked.error_message = str(exc)[:1000]
            if exhausted:
                locked.status = "FAILED"
            locked.save(update_fields=["status", "retry_count", "error_message", "updated_at"])

        if not exhausted:
            if getattr(self.request, "is_eager", False):
                return self.apply(args=[notification_id], retries=retries_used + 1).result
            raise self.retry(exc=exc, countdown=_retry_countdown(retries_used))
        return {"status": "FAILED", "notification_id": str(notification_id), "error": str(exc)}

    with transaction.atomic():
        locked = Notification.objects.select_for_update().get(id=notification_id)
        locked.status = "SENT"
        locked.sent_at = timezone.now()
        locked.error_message = ""
        locked.save(update_fields=["status", "sent_at", "error_message", "updated_at"])

    return {"status": "SENT", "notification_id": str(notification_id)}
