import uuid

from django.db import transaction
from django.utils.decorators import method_decorator
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cart.models import Cart, CartItem
from apps.cart.serializers import (
    CartItemAddSerializer,
    CartItemUpdateSerializer,
    CartMergeSerializer,
    CartSerializer,
)
from apps.cart.services import (
    CartServiceError,
    add_or_increment_cart_item,
    merge_guest_cart_into_member_cart,
)
from py_common.auth import get_jwt_payload_from_request


def get_current_user_id(request):
    payload = get_jwt_payload_from_request(request, expected_type="access", check_revoked=True)
    return payload.get("user_id") if payload else None


def get_or_create_cart(request) -> Cart:
    user_id = get_current_user_id(request)
    session_key = (
        request.headers.get("X-Session-Key")
        or request.COOKIES.get("session_key")
        or request.query_params.get("session_key")
    )

    if user_id:
        cart = Cart.objects.filter(user_id=user_id, is_active=True).first()
        if not cart:
            cart = Cart.objects.create(user_id=user_id)
        return cart

    if not session_key:
        session_key = str(uuid.uuid4())

    # Strictly scope guest carts to user_id__isnull=True to prevent cross-user cart access
    cart = Cart.objects.filter(session_key=session_key, user_id__isnull=True, is_active=True).first()
    if not cart:
        cart = Cart.objects.create(session_key=session_key)
    return cart


class CartDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        cart = get_or_create_cart(request)
        serializer = CartSerializer(cart)
        return Response(serializer.data, status=status.HTTP_200_OK)


@method_decorator(transaction.non_atomic_requests, name="dispatch")
class CartItemAddView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = CartItemAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        cart = get_or_create_cart(request)
        try:
            cart = add_or_increment_cart_item(
                cart=cart,
                variant_id=data["variant_id"],
                quantity=data["quantity"],
                is_selected=data.get("is_selected", True),
            )
        except CartServiceError as exc:
            return Response(exc.to_response_payload(), status=exc.status_code)

        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def patch(self, request, item_id):
        cart = get_or_create_cart(request)
        try:
            item = CartItem.objects.get(id=item_id, cart=cart)
        except CartItem.DoesNotExist:
            return Response({"error": "Cart item not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = CartItemUpdateSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        cart.refresh_from_db()
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)

    def delete(self, request, item_id):
        cart = get_or_create_cart(request)
        try:
            item = CartItem.objects.get(id=item_id, cart=cart)
            item.delete()
        except CartItem.DoesNotExist:
            return Response({"error": "Cart item not found."}, status=status.HTTP_404_NOT_FOUND)

        cart.refresh_from_db()
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)


@method_decorator(transaction.non_atomic_requests, name="dispatch")
class CartMergeView(APIView):
    """Merge an anonymous guest cart into the authenticated user's cart on login."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user_id = get_current_user_id(request)
        if not user_id:
            return Response(
                {
                    "error": {
                        "code": "AUTHENTICATION_REQUIRED",
                        "message": "Authentication credentials were not provided.",
                    }
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = CartMergeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session_key = (
            serializer.validated_data.get("session_key")
            or request.headers.get("X-Session-Key")
            or request.COOKIES.get("session_key")
            or ""
        ).strip()

        member_cart, merged_count, skipped_variant_ids = merge_guest_cart_into_member_cart(
            user_id=user_id,
            session_key=session_key,
        )
        data = CartSerializer(member_cart).data
        data["merged_count"] = merged_count
        data["skipped_variant_ids"] = skipped_variant_ids
        return Response(data, status=status.HTTP_200_OK)
