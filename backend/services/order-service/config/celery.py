"""Celery 5 application for order-service (queue: orders)."""

from py_common.celery import create_celery_app

app = create_celery_app("order-service", default_queue="orders")
