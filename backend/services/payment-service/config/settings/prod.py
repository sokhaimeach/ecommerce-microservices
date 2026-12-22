"""Production settings for payment-service with fail-fast security validation."""

from py_common.env import env_bool, validate_production_settings

from .base import *  # noqa: F401, F403

DEBUG = False
PAYMENT_SANDBOX_ENABLED = False

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
}

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_SECURE = env_bool("DJANGO_SECURE_COOKIES", True)
CSRF_COOKIE_SECURE = env_bool("DJANGO_SECURE_COOKIES", True)

validate_production_settings(
    service_name=SERVICE_NAME,
    secret_key=SECRET_KEY,
    allowed_hosts=ALLOWED_HOSTS,
    jwt_secret_key=JWT_SECRET_KEY,
    internal_service_key=INTERNAL_SERVICE_KEY,
    database_config=DATABASES["default"],
)
