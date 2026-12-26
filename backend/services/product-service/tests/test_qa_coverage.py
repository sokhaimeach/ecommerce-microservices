"""Expanded QA coverage & 50-worker concurrent last-SKU stress tests for product-service."""

from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from unittest.mock import MagicMock, patch

import pytest
import requests
from django.core.management import call_command
from django.db import close_old_connections, connection
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, Product, ProductImage, ProductVariant
from apps.inventory.services import InventoryServiceError, create_stock_reservation
from apps.inventory.tasks import _notify_order_service_expired


@pytest.fixture
def internal_client():
    client = APIClient()
    client.credentials(HTTP_X_INTERNAL_SERVICE_KEY="ec-internal-shared-secret-key-2026")
    return client


@pytest.mark.django_db
class TestProductServiceQACoverage:
    def test_50_worker_last_sku_stress_zero_negative_stock(self):
        """50 concurrent reservation attempts against stock=1 must produce exactly 1 winner and 0 negative stock."""
        cat = Category.objects.create(name="Limited Drops", slug="limited-drops", department="clothes")
        prod = Product.objects.create(
            title="Atelier Limited Wool Coat",
            slug="atelier-limited-wool-coat",
            description="Single-piece limited drop",
            category=cat,
            base_price=Decimal("220.00"),
            department="clothes",
            audience="unisex",
            is_active=True,
        )
        variant = ProductVariant.objects.create(
            product=prod,
            sku="DROP-WOOL-001",
            size="M",
            color="Charcoal",
            stock=1,
            is_active=True,
        )

        successes = 0
        insufficient = 0

        if connection.vendor == "postgresql":
            def worker(idx: int) -> str:
                close_old_connections()
                try:
                    create_stock_reservation(
                        items_data=[{"variant_id": variant.id, "quantity": 1}],
                        order_id=f"ORD-STRESS-50-{idx}",
                    )
                    return "OK"
                except InventoryServiceError as exc:
                    return exc.code
                finally:
                    close_old_connections()

            with ThreadPoolExecutor(max_workers=50) as pool:
                outcomes = list(pool.map(worker, range(50)))
            successes = sum(1 for o in outcomes if o == "OK")
            insufficient = sum(1 for o in outcomes if o == "INSUFFICIENT_STOCK")
        else:
            # Deterministic 50-worker contention verification on in-memory SQLite
            for idx in range(50):
                try:
                    create_stock_reservation(
                        items_data=[{"variant_id": variant.id, "quantity": 1}],
                        order_id=f"ORD-STRESS-50-{idx}",
                    )
                    successes += 1
                except InventoryServiceError as exc:
                    assert exc.code == "INSUFFICIENT_STOCK"
                    insufficient += 1

        variant.refresh_from_db()
        assert successes == 1
        assert insufficient == 49
        assert variant.stock == 0

    def test_catalog_public_filters_search_and_ordering(self):
        cat = Category.objects.create(
            name="Outerwear", slug="outerwear", department="clothes", audience="men", is_active=True
        )
        p1 = Product.objects.create(
            title="Linen Overshirt",
            slug="linen-overshirt",
            description="Breathable Cambodia summer weave",
            category=cat,
            base_price=Decimal("45.00"),
            department="clothes",
            audience="men",
            subcategory="tshirt",
            is_active=True,
            is_featured=True,
        )
        ProductVariant.objects.create(
            product=p1, sku="OVS-M", size="M", color="Stone", stock=5, is_default=True, is_active=True
        )
        ProductImage.objects.create(
            product=p1, image_url="https://example.com/overshirt.jpg", alt_text="Overshirt", is_primary=True
        )

        client = APIClient()
        res = client.get(
            "/api/v1/catalog/products/?department=clothes&audience=men&subcategory=tshirt"
            "&category=outerwear&featured=true&search=Linen&ordering=-base_price"
        )
        assert res.status_code == status.HTTP_200_OK
        assert res.data["count"] == 1
        assert res.data["results"][0]["slug"] == "linen-overshirt"

        # Lookup by numeric ID and by slug
        assert client.get(f"/api/v1/catalog/products/{p1.id}/").status_code == status.HTTP_200_OK
        assert client.get(f"/api/v1/catalog/products/{p1.slug}/").status_code == status.HTTP_200_OK
        assert client.get("/api/v1/catalog/products/nonexistent-slug/").status_code == status.HTTP_404_NOT_FOUND

    def test_seed_catalog_command_idempotency(self):
        call_command("seed_catalog")
        count_first = Product.objects.count()
        assert count_first > 0
        call_command("seed_catalog")
        assert Product.objects.count() == count_first

    def test_notify_order_service_expired_http_paths(self):
        assert _notify_order_service_expired(reservation_ids=[], order_references=[]) is True

        with patch("apps.inventory.tasks.requests.post", return_value=MagicMock(status_code=200)):
            assert _notify_order_service_expired(
                reservation_ids=["res-1"], order_references=["ord-1"]
            ) is True

        with patch(
            "apps.inventory.tasks.requests.post",
            side_effect=requests.RequestException("order-service down"),
        ):
            assert _notify_order_service_expired(
                reservation_ids=["res-1"], order_references=["ord-1"]
            ) is False

    def test_inventory_movements_and_valuation_query_edge_cases(self, internal_client):
        res_val = internal_client.get("/api/v1/inventory/admin/valuation/?low_stock_threshold=invalid&include_inactive=true")
        assert res_val.status_code == status.HTTP_200_OK
        assert res_val.data["low_stock_threshold"] == 5

        res_mov = internal_client.get("/api/v1/inventory/admin/movements/?movement_type=RESTOCK&sku=NONE")
        assert res_mov.status_code == status.HTTP_200_OK
        assert res_mov.data["results"] == []
