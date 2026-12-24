"""Test settings for notification-service."""

from py_common.env import build_database_config, env_bool

from .base import *  # noqa: F401, F403

DEBUG = False
SECRET_KEY = SECRET_KEY or "test-only-notification-service-secret-key-32-chars"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

DATABASES = build_database_config(
    BASE_DIR,
    default_db_name="notification_db",
    sqlite_filename="db_notification.sqlite3",
    force_sqlite=not env_bool("TEST_USE_POSTGRES", False),
)

CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_BROKER_URL = "memory://"
CELERY_RESULT_BACKEND = "cache+memory://"
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
DATABASES["default"]["ATOMIC_REQUESTS"] = False
