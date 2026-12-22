"""Environment-aware settings selector for notification-service."""

from py_common.env import get_django_env

_env = get_django_env()
if _env == "production":
    from .prod import *  # noqa: F401, F403
elif _env == "test":
    from .test import *  # noqa: F401, F403
else:
    from .dev import *  # noqa: F401, F403
