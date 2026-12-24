"""Test settings for product-service."""

from py_common.env import build_database_config, env_bool

from .base import *  # noqa: F401, F403

DEBUG = False
SECRET_KEY = SECRET_KEY or "test-only-product-service-secret-key-32-chars-min"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

DATABASES = build_database_config(
    BASE_DIR,
    default_db_name="product_db",
    sqlite_filename="db_product.sqlite3",
    force_sqlite=not env_bool("TEST_USE_POSTGRES", False),
)

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "ec-catalog-test-cache",
        "TIMEOUT": 120,
    }
}

CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_BROKER_URL = "memory://"
CELERY_RESULT_BACKEND = "cache+memory://"
