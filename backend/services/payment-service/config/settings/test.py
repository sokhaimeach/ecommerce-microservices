"""Test settings for payment-service."""

from py_common.env import build_database_config, env_bool

from .base import *  # noqa: F401, F403

DEBUG = False
SECRET_KEY = SECRET_KEY or "test-only-payment-service-secret-key-32-chars-min"
JWT_SECRET_KEY = JWT_SECRET_KEY or "test-only-jwt-secret-key-32-chars-minimum"
INTERNAL_SERVICE_KEY = INTERNAL_SERVICE_KEY or "test-only-internal-service-key-32-chars"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

DATABASES = build_database_config(
    BASE_DIR,
    default_db_name="payment_db",
    sqlite_filename="db_payment.sqlite3",
    force_sqlite=not env_bool("TEST_USE_POSTGRES", False),
)
DATABASES["default"]["ATOMIC_REQUESTS"] = False

CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_BROKER_URL = "memory://"
CELERY_RESULT_BACKEND = "cache+memory://"
