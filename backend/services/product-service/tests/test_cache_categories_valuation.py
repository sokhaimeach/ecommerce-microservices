"""Tests for Redis catalog cache invalidation, Admin Category CRUD, batch SKU quote, and Inventory Valuation (TASK-014)."""

from __future__ import annotations

from decimal import Decimal

import pytest
from django.core.cache import cache
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, Product, ProductVariant
from py_common.auth import generate_jwt_tokens


@pytest.fixture(autouse=True)
def clear_catalog_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def anon_client():
    return APIClient()


@pytest.fixture
def customer_client():
    client = APIClient()
    tokens = generate_jwt_tokens(
        user_id=101,
        email="customer@clothes.ec",
        username="customer",
        is_staff=False,
        is_superuser=False,
        role="customer",
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.fixture
def staff_client():
    client = APIClient()
    tokens = generate_jwt_tokens(
        user_id=1,
        email="staff@clothes.ec",
        username="staff",
        is_staff=True,
        is_superuser=False,
        role="staff",
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.fixture
def internal_client():
    client = APIClient()
    client.credentials(HTTP_X_INTERNAL_SERVICE_KEY="ec-internal-shared-secret-key-2026")
    return client


@pytest.fixture
def sample_catalog(db):
    tops = Category.objects.create(
        name="Tops",
        slug="tops",
        department="clothes",
        audience="unisex",
        sort_order=1,
    )
    shoes = Category.objects.create(
        name="Footwear",
        slug="footwear",
        department="shoes",
        audience="men",
        sort_order=2,
    )
    empty_cat = Category.objects.create(
        name="Seasonal",
        slug="seasonal",
        department="accessories",
        audience="all",
        sort_order=3,
    )

    tee = Product.objects.create(
        title="Atelier Linen Shirt",
        slug="atelier-linen-shirt",
        description="Breathable linen shirt",
        category=tops,
        department="clothes",
        audience="unisex",
        base_price=Decimal("45.00"),
        is_active=True,
    )
    v_m = ProductVariant.objects.create(
        product=tee,
        sku="LINEN-WHT-M",
        size="M",
        color="White",
        color_hex="#FFFFFF",
        stock=10,
        is_active=True,
        is_default=True,
    )
    v_l = ProductVariant.objects.create(
        product=tee,
        sku="LINEN-BLK-L",
        size="L",
        color="Black",
        color_hex="#111111",
        price_override=Decimal("52.50"),
        stock=3,
        is_active=True,
    )
    v_oos = ProductVariant.objects.create(
        product=tee,
        sku="LINEN-OLV-XL",
        size="XL",
        color="Olive",
        stock=0,
        is_active=True,
    )

    loafer = Product.objects.create(
        title="Leather Loafer",
        slug="leather-loafer",
        description="Handcrafted leather loafer",
        category=shoes,
        department="shoes",
        audience="men",
        base_price=Decimal("120.00"),
        is_active=True,
    )
    v_shoe = ProductVariant.objects.create(
        product=loafer,
        sku="LOAFER-BRN-42",
        size="42",
        color="Brown",
        stock=4,
        is_active=True,
    )

    # Inactive variant should be excluded from default valuation
    v_inactive = ProductVariant.objects.create(
        product=loafer,
        sku="LOAFER-OLD-41",
        size="41",
        color="Tan",
        stock=50,
        is_active=False,
    )

    return {
        "tops": tops,
        "shoes": shoes,
        "empty_cat": empty_cat,
        "tee": tee,
        "loafer": loafer,
        "v_m": v_m,
        "v_l": v_l,
        "v_oos": v_oos,
        "v_shoe": v_shoe,
        "v_inactive": v_inactive,
    }


@pytest.mark.django_db
class TestCatalogCacheAndInvalidation:
    def test_categories_endpoint_caches_and_invalidates_on_admin_write(
        self, anon_client, staff_client, sample_catalog
    ):
        # First call warms cache (hits DB)
        first = anon_client.get("/api/v1/catalog/categories/")
        assert first.status_code == status.HTTP_200_OK
        assert len(first.data) == 3

        # Second call serves from cache with 0 SELECT queries (SAVEPOINT from ATOMIC_REQUESTS is ignored)
        with CaptureQueriesContext(connection) as ctx:
            second = anon_client.get("/api/v1/catalog/categories/")
        assert second.status_code == status.HTTP_200_OK
        select_queries = [q for q in ctx if q["sql"].lstrip().upper().startswith("SELECT")]
        assert len(select_queries) == 0

        # Creating a category via Admin API immediately invalidates cache
        created = staff_client.post(
            "/api/v1/catalog/admin/categories/",
            {"name": "Outerwear", "department": "clothes", "audience": "unisex"},
            format="json",
        )
        assert created.status_code == status.HTTP_201_CREATED

        after_write = anon_client.get("/api/v1/catalog/categories/")
        assert after_write.status_code == status.HTTP_200_OK
        slugs = {c["slug"] for c in after_write.data}
        assert "outerwear" in slugs

    def test_product_list_and_detail_invalidate_immediately_on_price_update(
        self, anon_client, staff_client, sample_catalog
    ):
        tee = sample_catalog["tee"]

        # Warm list & detail cache
        list_resp = anon_client.get("/api/v1/catalog/products/")
        assert list_resp.status_code == status.HTTP_200_OK
        detail_resp = anon_client.get(f"/api/v1/catalog/products/{tee.slug}/")
        assert detail_resp.status_code == status.HTTP_200_OK
        assert detail_resp.data["price"] == "45.00"

        # Cache hit on detail (0 SELECT queries)
        with CaptureQueriesContext(connection) as ctx:
            cached_detail = anon_client.get(f"/api/v1/catalog/products/{tee.slug}/")
        assert cached_detail.status_code == status.HTTP_200_OK
        select_queries = [q for q in ctx if q["sql"].lstrip().upper().startswith("SELECT")]
        assert len(select_queries) == 0

        # Update price via Admin Product API -> stale cache invalidated
        patch_resp = staff_client.patch(
            f"/api/v1/catalog/admin/products/{tee.id}/",
            {"base_price": "59.00"},
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_200_OK

        fresh_detail = anon_client.get(f"/api/v1/catalog/products/{tee.slug}/")
        assert fresh_detail.status_code == status.HTTP_200_OK
        assert fresh_detail.data["price"] == "59.00"


@pytest.mark.django_db
class TestAdminCategoryCRUD:
    def test_admin_categories_enforces_staff_permission(self, anon_client, customer_client, sample_catalog):
        assert anon_client.get("/api/v1/catalog/admin/categories/").status_code in (
            status.HTTP_401_UNAUTHORIZED,
            status.HTTP_403_FORBIDDEN,
        )
        assert customer_client.get("/api/v1/catalog/admin/categories/").status_code == status.HTTP_403_FORBIDDEN
        assert (
            customer_client.post(
                "/api/v1/catalog/admin/categories/",
                {"name": "Unauthorized"},
                format="json",
            ).status_code
            == status.HTTP_403_FORBIDDEN
        )

    def test_admin_category_crud_and_safe_deletion_guard(self, staff_client, sample_catalog):
        # Create with auto-slug
        create_resp = staff_client.post(
            "/api/v1/catalog/admin/categories/",
            {"name": "Linen Collection", "department": "clothes", "audience": "women", "sort_order": 5},
            format="json",
        )
        assert create_resp.status_code == status.HTTP_201_CREATED
        cat_id = create_resp.data["id"]
        assert create_resp.data["slug"] == "linen-collection"
        assert create_resp.data["product_count"] == 0

        # Update & circular parent guard
        self_parent = staff_client.patch(
            f"/api/v1/catalog/admin/categories/{cat_id}/",
            {"parent": cat_id},
            format="json",
        )
        assert self_parent.status_code == status.HTTP_400_BAD_REQUEST

        update_resp = staff_client.patch(
            f"/api/v1/catalog/admin/categories/{cat_id}/",
            {"name": "Summer Linen", "sort_order": 2},
            format="json",
        )
        assert update_resp.status_code == status.HTTP_200_OK
        assert update_resp.data["name"] == "Summer Linen"

        # Non-empty category deletion MUST be blocked (409 Conflict)
        tops = sample_catalog["tops"]
        blocked_del = staff_client.delete(f"/api/v1/catalog/admin/categories/{tops.id}/")
        assert blocked_del.status_code == status.HTTP_409_CONFLICT
        assert blocked_del.data["error"]["code"] == "CATEGORY_IN_USE"
        assert Category.objects.filter(id=tops.id).exists()

        # Parent category with child MUST be blocked (409 Conflict)
        child = Category.objects.create(name="Sub Linen", slug="sub-linen", parent_id=cat_id)
        blocked_parent = staff_client.delete(f"/api/v1/catalog/admin/categories/{cat_id}/")
        assert blocked_parent.status_code == status.HTTP_409_CONFLICT
        assert blocked_parent.data["error"]["code"] == "CATEGORY_HAS_CHILDREN"
        child.delete()

        # Empty category deletion succeeds (204)
        ok_del = staff_client.delete(f"/api/v1/catalog/admin/categories/{cat_id}/")
        assert ok_del.status_code == status.HTTP_204_NO_CONTENT
        assert not Category.objects.filter(id=cat_id).exists()


@pytest.mark.django_db
class TestInternalVariantQuoteAPI:
    def test_quote_requires_internal_service_key(self, anon_client, staff_client, sample_catalog):
        v_m = sample_catalog["v_m"]
        assert (
            anon_client.post("/internal/catalog/variants/quote/", {"variant_ids": [v_m.id]}, format="json").status_code
            == status.HTTP_403_FORBIDDEN
        )
        assert (
            staff_client.post(
                "/internal/catalog/variants/quote/", {"variant_ids": [v_m.id]}, format="json"
            ).status_code
            == status.HTTP_403_FORBIDDEN
        )

    def test_quote_returns_authoritative_prices_and_missing_ids(self, internal_client, sample_catalog):
        v_m = sample_catalog["v_m"]
        v_l = sample_catalog["v_l"]
        v_inactive = sample_catalog["v_inactive"]

        resp = internal_client.post(
            "/internal/catalog/variants/quote/",
            {
                "items": [
                    {"variant_id": v_m.id, "quantity": 2},
                    {"variant_id": v_l.id, "quantity": 1},
                    {"variant_id": v_inactive.id, "quantity": 1},
                    {"variant_id": 999999, "quantity": 1},
                ]
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["missing_variant_ids"] == [999999]

        by_id = {q["variant_id"]: q for q in resp.data["quotes"]}
        assert by_id[v_m.id]["unit_price"] == "45.00"
        assert by_id[v_m.id]["line_total"] == "90.00"
        assert by_id[v_m.id]["is_available"] is True

        assert by_id[v_l.id]["unit_price"] == "52.50"
        assert by_id[v_l.id]["line_total"] == "52.50"
        assert by_id[v_l.id]["is_available"] is True

        assert by_id[v_inactive.id]["is_active"] is False
        assert by_id[v_inactive.id]["is_available"] is False


@pytest.mark.django_db
class TestAdminInventoryValuationAPI:
    def test_valuation_requires_staff_permission(self, anon_client, customer_client, sample_catalog):
        assert anon_client.get("/api/v1/inventory/admin/valuation/").status_code in (
            status.HTTP_401_UNAUTHORIZED,
            status.HTTP_403_FORBIDDEN,
        )
        assert customer_client.get("/api/v1/inventory/admin/valuation/").status_code == status.HTTP_403_FORBIDDEN

    def test_valuation_math_and_breakdowns(self, staff_client, sample_catalog):
        # Active SKUs:
        #   v_m:    10 * 45.00 = 450.00 (in stock)
        #   v_l:     3 * 52.50 = 157.50 (low stock <= 5)
        #   v_oos:   0 * 45.00 =   0.00 (out of stock)
        #   v_shoe:  4 * 120.00 = 480.00 (low stock <= 5)
        # Total active units = 17, Total active retail USD = 1087.50, KHR = 1087.50 * 4100 = 4458750
        resp = staff_client.get("/api/v1/inventory/admin/valuation/")
        assert resp.status_code == status.HTTP_200_OK
        data = resp.data

        assert data["total_skus"] == 4
        assert data["in_stock_skus"] == 3
        assert data["low_stock_skus"] == 2
        assert data["out_of_stock_skus"] == 1
        assert data["total_units"] == 17
        assert data["total_retail_value_usd"] == "1087.50"
        assert data["total_retail_value_khr"] == 4458750

        dept_map = {d["department"]: d for d in data["by_department"]}
        assert dept_map["clothes"]["retail_value_usd"] == "607.50"
        assert dept_map["clothes"]["total_units"] == 13
        assert dept_map["shoes"]["retail_value_usd"] == "480.00"
        assert dept_map["shoes"]["total_units"] == 4

        # Including inactive adds v_inactive (50 * 120.00 = 6000.00 -> 7087.50)
        incl_resp = staff_client.get("/api/v1/inventory/admin/valuation/?include_inactive=true")
        assert incl_resp.status_code == status.HTTP_200_OK
        assert incl_resp.data["total_skus"] == 5
        assert incl_resp.data["total_retail_value_usd"] == "7087.50"
