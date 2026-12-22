"""Transactional, idempotency, expiry, and PostgreSQL concurrency tests for stock reservations (TASK-015)."""

from __future__ import annotations

import datetime
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

import pytest
from django.core.cache import cache
from django.db import connection, connections
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, Product, ProductVariant
from apps.inventory.models import StockMovement, StockReservation
from apps.inventory.services import (
    InventoryServiceError,
    confirm_stock_reservation,
    create_stock_reservation,
    expire_stale_reservations,
    release_stock_reservation,
)

INTERNAL_KEY = "ec-internal-shared-secret-key-2026"


@pytest.fixture
def internal_client():
    client = APIClient()
    client.credentials(HTTP_X_INTERNAL_SERVICE_KEY=INTERNAL_KEY)
    return client


@pytest.fixture
def catalog_variants(db):
    cat = Category.objects.create(name="Outerwear", slug="outerwear-t15", department="clothes", audience="unisex")
    active_prod = Product.objects.create(
        title="Tailored Trench Coat",
        slug="tailored-trench-coat",
        description="Structured atelier coat",
        category=cat,
        department="clothes",
        audience="unisex",
        base_price=Decimal("120.00"),
        is_active=True,
    )
    inactive_prod = Product.objects.create(
        title="Archived Jacket",
        slug="archived-jacket",
        description="No longer sold",
        category=cat,
        department="clothes",
        audience="unisex",
        base_price=Decimal("90.00"),
        is_active=False,
    )
    v_primary = ProductVariant.objects.create(
        product=active_prod,
        sku="TRENCH-KHK-M",
        size="M",
        color="Khaki",
        color_hex="#C3B091",
        price_override=Decimal("135.50"),
        stock=10,
        is_active=True,
        is_default=True,
    )
    v_secondary = ProductVariant.objects.create(
        product=active_prod,
        sku="TRENCH-BLK-L",
        size="L",
        color="Black",
        color_hex="#111111",
        stock=8,
        is_active=True,
    )
    v_inactive = ProductVariant.objects.create(
        product=active_prod,
        sku="TRENCH-OLD-S",
        size="S",
        color="Navy",
        stock=5,
        is_active=False,
    )
    v_inactive_product = ProductVariant.objects.create(
        product=inactive_prod,
        sku="ARCH-BLK-M",
        size="M",
        color="Black",
        stock=5,
        is_active=True,
    )
    return {
        "v_primary": v_primary,
        "v_secondary": v_secondary,
        "v_inactive": v_inactive,
        "v_inactive_product": v_inactive_product,
    }


@pytest.mark.django_db
class TestStockReservationHardening:
    def test_rejects_inactive_variant_and_inactive_product(self, internal_client, catalog_variants):
        v_inactive = catalog_variants["v_inactive"]
        v_inactive_product = catalog_variants["v_inactive_product"]

        r1 = internal_client.post(
            "/internal/inventory/reservations/",
            {"order_id": "ORD-INACT-1", "items": [{"variant_id": v_inactive.id, "quantity": 1}]},
            format="json",
        )
        assert r1.status_code == status.HTTP_400_BAD_REQUEST
        assert r1.data["error"]["code"] == "VARIANT_INACTIVE"
        v_inactive.refresh_from_db()
        assert v_inactive.stock == 5

        r2 = internal_client.post(
            "/internal/inventory/reservations/",
            {"order_id": "ORD-INACT-2", "items": [{"variant_id": v_inactive_product.id, "quantity": 1}]},
            format="json",
        )
        assert r2.status_code == status.HTTP_400_BAD_REQUEST
        assert r2.data["error"]["code"] == "VARIANT_INACTIVE"
        v_inactive_product.refresh_from_db()
        assert v_inactive_product.stock == 5

    def test_aggregates_duplicate_variant_ids_and_returns_authoritative_pricing(
        self, internal_client, catalog_variants
    ):
        v_primary = catalog_variants["v_primary"]

        # Duplicate rows exceeding stock (6 + 5 = 11 > 10) must roll back cleanly
        over_resp = internal_client.post(
            "/internal/inventory/reservations/",
            {
                "order_id": "ORD-DUP-OVER",
                "items": [
                    {"variant_id": v_primary.id, "quantity": 6},
                    {"variant_id": v_primary.id, "quantity": 5},
                ],
            },
            format="json",
        )
        assert over_resp.status_code == status.HTTP_400_BAD_REQUEST
        assert over_resp.data["error"]["code"] == "INSUFFICIENT_STOCK"
        v_primary.refresh_from_db()
        assert v_primary.stock == 10

        # Valid duplicate rows (2 + 3 = 5) consolidate into a single item with authoritative pricing
        ok_resp = internal_client.post(
            "/internal/inventory/reservations/",
            {
                "order_id": "ORD-DUP-OK",
                "items": [
                    {"variant_id": v_primary.id, "quantity": 2},
                    {"variant_id": v_primary.id, "quantity": 3},
                ],
            },
            format="json",
        )
        assert ok_resp.status_code == status.HTTP_201_CREATED
        assert len(ok_resp.data["items"]) == 1
        item = ok_resp.data["items"][0]
        assert item["variant_id"] == v_primary.id
        assert item["quantity"] == 5
        assert item["unit_price"] == "135.50"
        assert item["line_total"] == "677.50"
        assert item["product_title"] == "Tailored Trench Coat"
        assert item["sku"] == "TRENCH-KHK-M"
        assert item["size"] == "M"
        assert item["color"] == "Khaki"

        v_primary.refresh_from_db()
        assert v_primary.stock == 5

    def test_idempotent_create_retry_with_same_order_id(self, internal_client, catalog_variants):
        v_primary = catalog_variants["v_primary"]
        payload = {"order_id": "ORD-RETRY-001", "items": [{"variant_id": v_primary.id, "quantity": 3}]}

        first = internal_client.post("/internal/inventory/reservations/", payload, format="json")
        second = internal_client.post("/internal/inventory/reservations/", payload, format="json")

        assert first.status_code == status.HTTP_201_CREATED
        assert second.status_code == status.HTTP_201_CREATED
        assert first.data["id"] == second.data["id"]

        v_primary.refresh_from_db()
        assert v_primary.stock == 7  # Deducted once, not twice

    def test_reservation_uses_db_not_catalog_cache_and_invalidates_cache(self, internal_client, catalog_variants):
        v_primary = catalog_variants["v_primary"]
        anon = APIClient()

        # Warm public catalog cache showing stock=10
        cache.clear()
        cached_before = anon.get(f"/api/v1/catalog/products/{v_primary.product.slug}/")
        assert cached_before.status_code == status.HTTP_200_OK

        # Reserve all 10 units directly against DB
        res = internal_client.post(
            "/internal/inventory/reservations/",
            {"order_id": "ORD-CACHE-1", "items": [{"variant_id": v_primary.id, "quantity": 10}]},
            format="json",
        )
        assert res.status_code == status.HTTP_201_CREATED

        # Subsequent reservation must fail against DB even though cache previously had stock=10
        res2 = internal_client.post(
            "/internal/inventory/reservations/",
            {"order_id": "ORD-CACHE-2", "items": [{"variant_id": v_primary.id, "quantity": 1}]},
            format="json",
        )
        assert res2.status_code == status.HTTP_400_BAD_REQUEST
        assert res2.data["error"]["code"] == "INSUFFICIENT_STOCK"

        # Public catalog endpoint reflects updated stock=0 after cache invalidation
        fresh_after = anon.get(f"/api/v1/catalog/products/{v_primary.product.slug}/")
        v_data = next(v for v in fresh_after.data["variants"] if v["id"] == v_primary.id)
        assert v_data["stock"] == 0

    def test_expired_reservation_cannot_be_confirmed_and_sweeper_restores_stock(
        self, internal_client, catalog_variants
    ):
        v_primary = catalog_variants["v_primary"]
        res = create_stock_reservation(
            items_data=[{"variant_id": v_primary.id, "quantity": 4}],
            order_id="ORD-EXP-1",
            ttl_minutes=15,
        )
        v_primary.refresh_from_db()
        assert v_primary.stock == 6

        # Force expiry timestamp into the past
        StockReservation.objects.filter(id=res.id).update(
            expires_at=timezone.now() - datetime.timedelta(minutes=1)
        )

        # Confirming an overdue reservation expires it, restores stock, and returns 400
        confirm_resp = internal_client.post(f"/internal/inventory/reservations/{res.id}/confirm/")
        assert confirm_resp.status_code == status.HTTP_400_BAD_REQUEST
        assert confirm_resp.data["error"]["code"] == "RESERVATION_EXPIRED"

        res.refresh_from_db()
        v_primary.refresh_from_db()
        assert res.status == "EXPIRED"
        assert v_primary.stock == 10

        # Releasing an already-EXPIRED reservation is an idempotent no-op (does NOT double-restock)
        rel_resp = internal_client.post(f"/internal/inventory/reservations/{res.id}/release/")
        assert rel_resp.status_code == status.HTTP_200_OK
        assert rel_resp.data["status"] == "EXPIRED"
        v_primary.refresh_from_db()
        assert v_primary.stock == 10

        # Test batch sweeper directly
        res_stale = create_stock_reservation(
            items_data=[{"variant_id": v_primary.id, "quantity": 3}],
            order_id="ORD-EXP-2",
            ttl_minutes=15,
        )
        StockReservation.objects.filter(id=res_stale.id).update(
            expires_at=timezone.now() - datetime.timedelta(minutes=2)
        )
        swept = expire_stale_reservations()
        assert swept == 1
        res_stale.refresh_from_db()
        v_primary.refresh_from_db()
        assert res_stale.status == "EXPIRED"
        assert v_primary.stock == 10


@pytest.mark.django_db(transaction=True)
class TestPostgresReservationConcurrency:
    """Real multi-threaded row-lock concurrency tests executed against PostgreSQL."""

    def _require_postgres(self):
        if connection.vendor != "postgresql":
            pytest.skip("Multi-threaded row-lock concurrency tests require PostgreSQL (set TEST_USE_POSTGRES=True).")

    def test_concurrent_reservations_never_oversell(self):
        self._require_postgres()
        cat = Category.objects.create(name="Conc", slug="conc-oversell")
        prod = Product.objects.create(
            title="Limited Edition Tee",
            slug="limited-edition-tee",
            description="Only 5 units",
            category=cat,
            base_price=Decimal("30.00"),
            is_active=True,
        )
        variant = ProductVariant.objects.create(
            product=prod,
            sku="LTD-BLK-M",
            size="M",
            color="Black",
            stock=5,
            is_active=True,
        )

        def worker(idx: int) -> str:
            try:
                create_stock_reservation(
                    items_data=[{"variant_id": variant.id, "quantity": 1}],
                    order_id=f"ORD-CONC-{idx}",
                )
                return "OK"
            except InventoryServiceError as exc:
                return exc.code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(worker, range(12)))

        assert results.count("OK") == 5
        assert results.count("INSUFFICIENT_STOCK") == 7

        variant.refresh_from_db()
        assert variant.stock == 0

    def test_concurrent_releases_restore_stock_exactly_once(self):
        self._require_postgres()
        cat = Category.objects.create(name="ConcRel", slug="conc-release")
        prod = Product.objects.create(
            title="Release Race Shirt",
            slug="release-race-shirt",
            description="Race test",
            category=cat,
            base_price=Decimal("40.00"),
            is_active=True,
        )
        variant = ProductVariant.objects.create(
            product=prod,
            sku="REL-WHT-M",
            size="M",
            color="White",
            stock=10,
            is_active=True,
        )
        res = create_stock_reservation(
            items_data=[{"variant_id": variant.id, "quantity": 4}],
            order_id="ORD-RACE-REL",
        )
        variant.refresh_from_db()
        assert variant.stock == 6

        def release_worker(_: int) -> str:
            try:
                updated = release_stock_reservation(res.id)
                return updated.status
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=10) as pool:
            statuses = list(pool.map(release_worker, range(10)))

        assert all(s == "RELEASED" for s in statuses)
        variant.refresh_from_db()
        assert variant.stock == 10  # Restored exactly once (+4), never double-released
        assert StockMovement.objects.filter(reference_id=str(res.id), movement_type="RELEASE").count() == 1

    def test_concurrent_confirms_record_purchase_once(self):
        self._require_postgres()
        cat = Category.objects.create(name="ConcConf", slug="conc-confirm")
        prod = Product.objects.create(
            title="Confirm Race Shirt",
            slug="confirm-race-shirt",
            description="Race test",
            category=cat,
            base_price=Decimal("40.00"),
            is_active=True,
        )
        variant = ProductVariant.objects.create(
            product=prod,
            sku="CONF-WHT-M",
            size="M",
            color="White",
            stock=10,
            is_active=True,
        )
        res = create_stock_reservation(
            items_data=[{"variant_id": variant.id, "quantity": 2}],
            order_id="ORD-RACE-CONF",
        )

        def confirm_worker(_: int) -> str:
            try:
                updated = confirm_stock_reservation(res.id)
                return updated.status
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=10) as pool:
            statuses = list(pool.map(confirm_worker, range(10)))

        assert all(s == "CONFIRMED" for s in statuses)
        assert StockMovement.objects.filter(reference_id=str(res.id), movement_type="PURCHASE").count() == 1

    def test_cross_variant_opposite_order_reservations_never_deadlock(self):
        self._require_postgres()
        cat = Category.objects.create(name="ConcDeadlock", slug="conc-deadlock")
        prod = Product.objects.create(
            title="Deadlock Guard Pair",
            slug="deadlock-guard-pair",
            description="Pair test",
            category=cat,
            base_price=Decimal("25.00"),
            is_active=True,
        )
        v1 = ProductVariant.objects.create(product=prod, sku="DL-1", size="S", color="Red", stock=20, is_active=True)
        v2 = ProductVariant.objects.create(product=prod, sku="DL-2", size="M", color="Blue", stock=20, is_active=True)

        def worker(idx: int) -> str:
            items = (
                [{"variant_id": v1.id, "quantity": 1}, {"variant_id": v2.id, "quantity": 1}]
                if idx % 2 == 0
                else [{"variant_id": v2.id, "quantity": 1}, {"variant_id": v1.id, "quantity": 1}]
            )
            try:
                create_stock_reservation(items_data=items, order_id=f"ORD-DL-{idx}")
                return "OK"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=10) as pool:
            results = list(pool.map(worker, range(10)))

        assert results.count("OK") == 10
        v1.refresh_from_db()
        v2.refresh_from_db()
        assert v1.stock == 10
        assert v2.stock == 10
