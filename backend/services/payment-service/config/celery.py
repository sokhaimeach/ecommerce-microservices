"""Celery 5 application for payment-service (queue: payments)."""

from py_common.celery import create_celery_app

app = create_celery_app("payment-service", default_queue="payments")
