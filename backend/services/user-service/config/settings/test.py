"""Test settings for user-service."""

from py_common.env import build_database_config, env_bool

from .base import *  # noqa: F401, F403

DEBUG = False
SECRET_KEY = SECRET_KEY or "test-only-user-service-secret-key-32-chars-minimum"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

DATABASES = build_database_config(
    BASE_DIR,
    default_db_name="user_db",
    sqlite_filename="db_user.sqlite3",
    force_sqlite=not env_bool("TEST_USE_POSTGRES", False),
)

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]
