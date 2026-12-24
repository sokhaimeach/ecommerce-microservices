"""Celery 5 application for product-service (queue: inventory)."""

from py_common.celery import create_celery_app

app = create_celery_app("product-service", default_queue="inventory")
