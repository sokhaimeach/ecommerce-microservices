"""Redis-backed catalog cache helpers with O(1) versioned write invalidation."""

from __future__ import annotations

import hashlib
from typing import Any, Optional
from urllib.parse import urlencode

from django.conf import settings
from django.core.cache import cache

CATALOG_VERSION_KEY = "catalog:version"
DEFAULT_CATALOG_TTL = getattr(settings, "CATALOG_CACHE_TTL_SECONDS", 120)


def get_catalog_cache_version() -> int:
    try:
        version = cache.get(CATALOG_VERSION_KEY)
        if version is None:
            cache.set(CATALOG_VERSION_KEY, 1, timeout=None)
            return 1
        return int(version)
    except Exception:
        return 1


def invalidate_catalog_cache() -> int:
    """Bump the catalog namespace version so all cached catalog/category views miss immediately."""
    try:
        try:
            return int(cache.incr(CATALOG_VERSION_KEY))
        except ValueError:
            current = cache.get(CATALOG_VERSION_KEY) or 1
            next_version = int(current) + 1
            cache.set(CATALOG_VERSION_KEY, next_version, timeout=None)
            return next_version
    except Exception:
        return 1


def make_categories_cache_key() -> str:
    return f"catalog:v{get_catalog_cache_version()}:categories:list"


def make_products_list_cache_key(query_params) -> str:
    items = sorted((k, v) for k, v in query_params.items())
    digest = hashlib.sha256(urlencode(items).encode("utf-8")).hexdigest()[:16]
    return f"catalog:v{get_catalog_cache_version()}:products:list:{digest}"


def make_product_detail_cache_key(lookup_value: str) -> str:
    return f"catalog:v{get_catalog_cache_version()}:products:detail:{lookup_value}"


def cache_get_safe(key: str) -> Optional[Any]:
    try:
        return cache.get(key)
    except Exception:
        return None


def cache_set_safe(key: str, value: Any, timeout: int = DEFAULT_CATALOG_TTL) -> None:
    try:
        cache.set(key, value, timeout=timeout)
    except Exception:
        pass
