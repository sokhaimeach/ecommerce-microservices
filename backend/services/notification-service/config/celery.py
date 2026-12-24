"""Celery 5 application for notification-service (queue: notifications)."""

from py_common.celery import create_celery_app

app = create_celery_app("notification-service", default_queue="notifications")
