from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.utils import timezone

from apps.catalog.models import Category, Product, ProductVariant
from apps.inventory.models import StockMovement, StockReservation, StockReservationItem
from apps.inventory.tasks import expire_stale_reservations, release_cancelled_order_stock


@pytest.mark.django_db
class TestReservationSweeperTasks:

    def _make_variant(self, sku="SWEEP-SKU-1", stock=10):
        cat = Category.objects.create(name=f"Cat-{sku}", slug=f"cat-{sku.lower()}")
        prod = Product.objects.create(
            category=cat,
            title=f"Prod {sku}",
            slug=f"prod-{sku.lower()}",
            base_price=Decimal("25.00"),
            is_active=True,
        )
        return ProductVariant.objects.create(
            product=prod,
            sku=sku,
            size="M",
            color="Black",
            stock=stock,
            is_active=True,
        )

    @patch("apps.inventory.tasks._notify_order_service_expired")
    def test_expire_stale_reservations_task_releases_stock_and_notifies_order_service(self, mock_notify):
        mock_notify.return_value = True
        variant = self._make_variant(sku="SWEEP-001", stock=7)

        # Stale reservation (expired 2 minutes ago)
        stale = StockReservation.objects.create(
            order_id="CLO-EXPIRED-001",
            status="PENDING",
            expires_at=timezone.now() - timedelta(minutes=2),
        )
        StockReservationItem.objects.create(reservation=stale, variant=variant, quantity=3)

        # Fresh reservation (expires in 10 minutes) must NOT be swept
        fresh = StockReservation.objects.create(
            order_id="CLO-FRESH-002",
            status="PENDING",
            expires_at=timezone.now() + timedelta(minutes=10),
        )
        StockReservationItem.objects.create(reservation=fresh, variant=variant, quantity=2)

        result = expire_stale_reservations.apply().get()
        assert result["expired_count"] == 1
        assert result["expired_order_ids"] == ["CLO-EXPIRED-001"]
        assert result["order_service_notified"] is True

        stale.refresh_from_db()
        fresh.refresh_from_db()
        variant.refresh_from_db()
        assert stale.status == "EXPIRED"
        assert fresh.status == "PENDING"
        assert variant.stock == 10
        assert StockMovement.objects.filter(
            variant=variant, movement_type="RELEASE", reference_id=str(stale.id)
        ).exists()
        mock_notify.assert_called_once_with(
            reservation_ids=[str(stale.id)],
            order_references=["CLO-EXPIRED-001"],
        )

    def test_release_cancelled_order_stock_task_is_idempotent(self):
        variant = self._make_variant(sku="SWEEP-002", stock=5)
        res = StockReservation.objects.create(
            order_id="CLO-CANCEL-001",
            status="PENDING",
            expires_at=timezone.now() + timedelta(minutes=15),
        )
        StockReservationItem.objects.create(reservation=res, variant=variant, quantity=4)

        out1 = release_cancelled_order_stock.apply(args=[str(res.id)]).get()
        out2 = release_cancelled_order_stock.apply(args=[str(res.id)]).get()

        assert out1["status"] == "RELEASED"
        assert out2["status"] == "RELEASED"
        variant.refresh_from_db()
        assert variant.stock == 9
