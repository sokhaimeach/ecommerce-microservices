"""Base Django settings for payment-service."""

import os
from pathlib import Path

from py_common.env import (
    build_database_config,
    env_bool,
    env_list,
    is_test_mode,
    load_service_dotenv,
)

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SERVICE_NAME = "payment-service"

# Load optional local .env without overriding Docker/OS env vars (skipped in prod/test)
load_service_dotenv(BASE_DIR)

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "").strip()
DEBUG = env_bool("DJANGO_DEBUG", False)
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", ["localhost", "127.0.0.1", "payment-service", "gateway"])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "corsheaders",
    "rest_framework",
    "django_prometheus",
    "drf_spectacular",
    # Local Domain Apps
    "apps.core.apps.CoreConfig",
    "apps.payments.apps.PaymentsConfig",
]

MIDDLEWARE = [
    "django_prometheus.middleware.PrometheusBeforeMiddleware",
    "py_common.middleware.RequestIDAndLoggingMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "django_prometheus.middleware.PrometheusAfterMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = build_database_config(
    BASE_DIR,
    default_db_name="payment_db",
    sqlite_filename="db_payment.sqlite3",
    force_sqlite=is_test_mode() and not env_bool("TEST_USE_POSTGRES", False),
)
# Disable blanket ATOMIC_REQUESTS so outbound S2S/Bakong HTTP calls never hold open DB transactions;
# all local DB mutations use explicit transaction.atomic() blocks.
DATABASES["default"]["ATOMIC_REQUESTS"] = False

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Phnom_Penh"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS",
    ["http://localhost:4200", "http://localhost:4201", "http://127.0.0.1:4200", "http://127.0.0.1:4201"],
)
CORS_ALLOW_CREDENTIALS = True

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",
    ],
    "EXCEPTION_HANDLER": "py_common.exceptions.custom_exception_handler",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Clothes Apparel Co. - Payment Service API",
    "VERSION": "1.0.0",
    "OAS_VERSION": "3.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# Shared Auth & Infrastructure
JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "").strip()
INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY", "").strip()
REDIS_URL = os.environ.get("REDIS_URL", "").strip()

# Downstream Internal Microservice URL
ORDER_SERVICE_URL = os.environ.get("ORDER_SERVICE_URL", "http://order-service:8000").strip()

# Bakong KHQR Settings (payment-service only)
PAYMENT_SANDBOX_ENABLED = env_bool("PAYMENT_SANDBOX_ENABLED", False)
BAKONG_ACCOUNT_ID = os.environ.get("BAKONG_ACCOUNT_ID", "clothes@abaa").strip()
BAKONG_MERCHANT_NAME = os.environ.get("BAKONG_MERCHANT_NAME", "Clothes Apparel Co").strip()
BAKONG_MERCHANT_CITY = os.environ.get("BAKONG_MERCHANT_CITY", "Phnom Penh").strip()
BAKONG_PHONE_NUMBER = os.environ.get("BAKONG_PHONE_NUMBER", "").strip()
BAKONG_API_URL = os.environ.get("BAKONG_API_URL", "https://api-bakong.nbc.gov.kh/v1/").strip()
BAKONG_API_TOKEN = os.environ.get("BAKONG_API_TOKEN", "").strip()
BAKONG_WEBHOOK_SECRET = os.environ.get("BAKONG_WEBHOOK_SECRET", "").strip()

# Celery 5 & Beat Configuration (queue: payments)
from py_common.celery import build_celery_settings  # noqa: E402

globals().update(
    build_celery_settings(
        default_queue="payments",
        beat_schedule={
            "relay-payment-outbox-every-30s": {
                "task": "apps.payments.tasks.relay_payment_outbox_events",
                "schedule": 30.0,
                "options": {"queue": "payments"},
            },
        },
    )
)
