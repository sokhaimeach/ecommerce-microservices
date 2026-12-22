"""Read-only inventory analytics and valuation selectors for product-service."""

from __future__ import annotations

from collections import defaultdict
from decimal import Decimal
from typing import Any, Dict

from apps.catalog.models import ProductVariant

KHR_EXCHANGE_RATE = 4100


def compute_inventory_valuation(
    *,
    low_stock_threshold: int = 5,
    include_inactive: bool = False,
) -> Dict[str, Any]:
    """Compute authoritative retail inventory valuation using exact Decimal arithmetic."""
    qs = ProductVariant.objects.select_related("product", "product__category")
    if not include_inactive:
        qs = qs.filter(is_active=True, product__is_active=True)

    total_skus = 0
    in_stock_skus = 0
    low_stock_skus = 0
    out_of_stock_skus = 0
    total_units = 0
    total_value_usd = Decimal("0.00")

    dept_buckets: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"sku_count": 0, "total_units": 0, "retail_value_usd": Decimal("0.00")}
    )
    cat_buckets: Dict[int, Dict[str, Any]] = {}

    for variant in qs.iterator():
        total_skus += 1
        stock = int(variant.stock)
        unit_price = variant.effective_price.quantize(Decimal("0.01"))
        variant_value = (unit_price * stock).quantize(Decimal("0.01"))

        total_units += stock
        total_value_usd += variant_value

        if stock == 0:
            out_of_stock_skus += 1
        else:
            in_stock_skus += 1
            if stock <= low_stock_threshold:
                low_stock_skus += 1

        dept = variant.product.department or "all"
        dept_buckets[dept]["sku_count"] += 1
        dept_buckets[dept]["total_units"] += stock
        dept_buckets[dept]["retail_value_usd"] += variant_value

        cat = variant.product.category
        if cat.id not in cat_buckets:
            cat_buckets[cat.id] = {
                "category_id": cat.id,
                "category_name": cat.name,
                "category_slug": cat.slug,
                "sku_count": 0,
                "total_units": 0,
                "retail_value_usd": Decimal("0.00"),
            }
        cat_buckets[cat.id]["sku_count"] += 1
        cat_buckets[cat.id]["total_units"] += stock
        cat_buckets[cat.id]["retail_value_usd"] += variant_value

    total_value_usd = total_value_usd.quantize(Decimal("0.01"))
    total_value_khr = int((total_value_usd * Decimal(KHR_EXCHANGE_RATE)).quantize(Decimal("1")))

    by_department = [
        {
            "department": dept,
            "sku_count": data["sku_count"],
            "total_units": data["total_units"],
            "retail_value_usd": str(data["retail_value_usd"].quantize(Decimal("0.01"))),
        }
        for dept, data in sorted(dept_buckets.items(), key=lambda item: item[1]["retail_value_usd"], reverse=True)
    ]

    by_category = [
        {
            "category_id": data["category_id"],
            "category_name": data["category_name"],
            "category_slug": data["category_slug"],
            "sku_count": data["sku_count"],
            "total_units": data["total_units"],
            "retail_value_usd": str(data["retail_value_usd"].quantize(Decimal("0.01"))),
        }
        for data in sorted(cat_buckets.values(), key=lambda item: item["retail_value_usd"], reverse=True)
    ]

    return {
        "total_skus": total_skus,
        "in_stock_skus": in_stock_skus,
        "low_stock_skus": low_stock_skus,
        "out_of_stock_skus": out_of_stock_skus,
        "total_units": total_units,
        "total_retail_value_usd": str(total_value_usd),
        "total_retail_value_khr": total_value_khr,
        "low_stock_threshold": low_stock_threshold,
        "by_department": by_department,
        "by_category": by_category,
    }
