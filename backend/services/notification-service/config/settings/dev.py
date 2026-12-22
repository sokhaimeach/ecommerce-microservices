"""Local development settings for notification-service."""

from py_common.env import env_bool

from .base import *  # noqa: F401, F403

DEBUG = env_bool("DJANGO_DEBUG", True)

if not SECRET_KEY:
    SECRET_KEY = "dev-only-notification-service-secret-key-do-not-use-in-prod"
