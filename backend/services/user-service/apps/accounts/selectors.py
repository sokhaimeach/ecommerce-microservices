"""Read-only database query selectors for user-service accounts."""

from __future__ import annotations

from typing import Optional

from django.db.models import Q, QuerySet

from apps.accounts.models import CustomerAddress, User


def parse_bool_query_param(value: Optional[str]) -> Optional[bool]:
    if value is None:
        return None
    normalized = str(value).strip().lower()
    if normalized in ("true", "1", "yes"):
        return True
    if normalized in ("false", "0", "no"):
        return False
    return None


def list_customers(
    *,
    search: str = "",
    is_active: Optional[bool] = None,
    city_province: str = "",
) -> QuerySet[User]:
    """Return filtered customer-only directory queryset with prefetched addresses."""
    qs = (
        User.objects.filter(
            role=User.Role.CUSTOMER,
            is_staff=False,
            is_superuser=False,
        )
        .prefetch_related("addresses")
        .order_by("-date_joined", "-id")
    )

    if search:
        qs = qs.filter(
            Q(email__icontains=search)
            | Q(username__icontains=search)
            | Q(first_name__icontains=search)
            | Q(last_name__icontains=search)
            | Q(phone__icontains=search)
            | Q(telegram__icontains=search)
            | Q(addresses__city_province__icontains=search)
        ).distinct()

    if is_active is not None:
        qs = qs.filter(is_active=is_active)

    if city_province:
        qs = qs.filter(addresses__city_province__iexact=city_province).distinct()

    return qs


def list_staff_and_riders(
    *,
    role: str = "",
    search: str = "",
    is_active: Optional[bool] = None,
) -> QuerySet[User]:
    """Return filtered staff and courier/rider accounts ordered by privilege."""
    qs = (
        User.objects.filter(
            Q(role__in=[User.Role.STAFF, User.Role.RIDER])
            | Q(is_staff=True)
            | Q(is_superuser=True)
        )
        .prefetch_related("addresses")
        .order_by("-is_superuser", "-is_staff", "-date_joined", "-id")
    )

    if role in (User.Role.STAFF, User.Role.RIDER):
        qs = qs.filter(role=role)

    if search:
        qs = qs.filter(
            Q(email__icontains=search)
            | Q(username__icontains=search)
            | Q(first_name__icontains=search)
            | Q(last_name__icontains=search)
            | Q(phone__icontains=search)
            | Q(telegram__icontains=search)
        )

    if is_active is not None:
        qs = qs.filter(is_active=is_active)

    return qs


def list_user_addresses(user: User) -> QuerySet[CustomerAddress]:
    """Return a customer's saved Cambodia addresses with default first."""
    return CustomerAddress.objects.filter(user=user).order_by("-is_default", "-created_at")
