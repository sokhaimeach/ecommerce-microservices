"""Real PostgreSQL analytics and aggregation selectors for order-service."""

from __future__ import annotations

import datetime
from collections import defaultdict
from decimal import Decimal
from typing import Any, Dict, Optional

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.orders.models import Order, OrderItem

RANGE_DAYS_MAP = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
}


def _resolve_date_window(range_param: str) -> tuple[str, Optional[datetime.date], datetime.date]:
    normalized = (range_param or "30d").strip().lower()
    today = timezone.localdate()
    if normalized == "all":
        return "all", None, today
    days = RANGE_DAYS_MAP.get(normalized, 30)
    canonical = f"{days}d"
    start_date = today - datetime.timedelta(days=days - 1)
    return canonical, start_date, today


def get_revenue_trajectory(*, range_param: str = "30d") -> Dict[str, Any]:
    """Return daily time-series revenue and order counts over the requested window."""
    canonical_range, start_date, end_date = _resolve_date_window(range_param if range_param != "all" else "30d")
    assert start_date is not None

    start_dt = timezone.make_aware(datetime.datetime.combine(start_date, datetime.time.min))

    rows = (
        Order.objects.filter(created_at__gte=start_dt)
        .exclude(status="CANCELLED")
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(
            orders_count=Count("id"),
            paid_orders_count=Count("id", filter=Q(payment_status="PAID")),
            revenue_usd=Sum("total_usd", filter=Q(payment_status="PAID")),
        )
        .order_by("day")
    )

    by_day = {}
    for row in rows:
        day_val = row["day"]
        if isinstance(day_val, datetime.datetime):
            day_val = day_val.date()
        by_day[day_val] = {
            "orders_count": int(row["orders_count"] or 0),
            "paid_orders_count": int(row["paid_orders_count"] or 0),
            "revenue_usd": Decimal(str(row["revenue_usd"] or "0.00")).quantize(Decimal("0.01")),
        }

    series = []
    total_revenue = Decimal("0.00")
    total_orders = 0
    paid_orders = 0

    cursor = start_date
    while cursor <= end_date:
        bucket = by_day.get(
            cursor,
            {"orders_count": 0, "paid_orders_count": 0, "revenue_usd": Decimal("0.00")},
        )
        total_revenue += bucket["revenue_usd"]
        total_orders += bucket["orders_count"]
        paid_orders += bucket["paid_orders_count"]
        series.append(
            {
                "date": cursor.isoformat(),
                "revenue_usd": str(bucket["revenue_usd"]),
                "orders_count": bucket["orders_count"],
                "paid_orders_count": bucket["paid_orders_count"],
            }
        )
        cursor += datetime.timedelta(days=1)

    return {
        "range": canonical_range,
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "total_revenue_usd": str(total_revenue.quantize(Decimal("0.01"))),
        "total_orders": total_orders,
        "paid_orders": paid_orders,
        "series": series,
    }


def get_sales_breakdown(*, range_param: str = "30d", top_limit: int = 10) -> Dict[str, Any]:
    """Return real DB breakdown by payment method, Cambodia province, and top SKUs."""
    canonical_range, start_date, end_date = _resolve_date_window(range_param)

    orders_qs = Order.objects.all()
    if start_date is not None:
        start_dt = timezone.make_aware(datetime.datetime.combine(start_date, datetime.time.min))
        orders_qs = orders_qs.filter(created_at__gte=start_dt)

    active_orders = orders_qs.exclude(status="CANCELLED")
    paid_orders_qs = active_orders.filter(payment_status="PAID")

    total_orders = orders_qs.count()
    cancelled_orders = orders_qs.filter(status="CANCELLED").count()
    paid_orders = paid_orders_qs.count()
    total_revenue = Decimal(str(paid_orders_qs.aggregate(total=Sum("total_usd"))["total"] or "0.00")).quantize(
        Decimal("0.01")
    )
    aov = (
        (total_revenue / Decimal(paid_orders)).quantize(Decimal("0.01"))
        if paid_orders > 0
        else Decimal("0.00")
    )

    # 1. Revenue & orders by payment method
    pm_rows = (
        active_orders.values("payment_method")
        .annotate(
            orders_count=Count("id"),
            paid_orders_count=Count("id", filter=Q(payment_status="PAID")),
            revenue_usd=Sum("total_usd", filter=Q(payment_status="PAID")),
        )
        .order_by("-revenue_usd", "payment_method")
    )
    by_payment_method = [
        {
            "payment_method": row["payment_method"],
            "orders_count": int(row["orders_count"] or 0),
            "paid_orders_count": int(row["paid_orders_count"] or 0),
            "revenue_usd": str(Decimal(str(row["revenue_usd"] or "0.00")).quantize(Decimal("0.01"))),
        }
        for row in pm_rows
    ]

    # 2. Revenue & orders by Cambodia city/province
    province_rows = (
        active_orders.values("city_province")
        .annotate(
            orders_count=Count("id"),
            revenue_usd=Sum("total_usd", filter=Q(payment_status="PAID")),
        )
        .order_by("-revenue_usd", "-orders_count", "city_province")
    )
    by_province = [
        {
            "city_province": row["city_province"] or "Unknown",
            "orders_count": int(row["orders_count"] or 0),
            "revenue_usd": str(Decimal(str(row["revenue_usd"] or "0.00")).quantize(Decimal("0.01"))),
        }
        for row in province_rows
    ]

    # 3. Top SKUs across non-cancelled paid orders
    sku_buckets: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"product_title": "", "units_sold": 0, "revenue_usd": Decimal("0.00")}
    )
    items_qs = OrderItem.objects.filter(order__in=paid_orders_qs).values(
        "sku", "product_title", "quantity", "line_total"
    )
    for item in items_qs:
        sku = item["sku"]
        sku_buckets[sku]["product_title"] = item["product_title"]
        sku_buckets[sku]["units_sold"] += int(item["quantity"])
        sku_buckets[sku]["revenue_usd"] += Decimal(str(item["line_total"] or "0.00")).quantize(Decimal("0.01"))

    top_skus = [
        {
            "sku": sku,
            "product_title": data["product_title"],
            "units_sold": data["units_sold"],
            "revenue_usd": str(data["revenue_usd"].quantize(Decimal("0.01"))),
        }
        for sku, data in sorted(
            sku_buckets.items(),
            key=lambda pair: (pair[1]["revenue_usd"], pair[1]["units_sold"]),
            reverse=True,
        )[:top_limit]
    ]

    return {
        "range": canonical_range,
        "start_date": start_date.isoformat() if start_date else None,
        "end_date": end_date.isoformat(),
        "summary": {
            "total_orders": total_orders,
            "paid_orders": paid_orders,
            "cancelled_orders": cancelled_orders,
            "total_revenue_usd": str(total_revenue),
            "average_order_value_usd": str(aov),
        },
        "by_payment_method": by_payment_method,
        "by_province": by_province,
        "top_skus": top_skus,
    }
