from django.db import connection, transaction
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from rest_framework import status, generics, permissions, viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from apps.orders.models import (
    Courier,
    Order,
    ShippingMethod,
    OrderStatusHistory,
    DeliveryShipment,
    DeliveryTimelineEvent,
)
from apps.orders.selectors import get_revenue_trajectory, get_sales_breakdown
from apps.orders.serializers import (
    AdminShippingMethodSerializer,
    AssignCourierSerializer,
    CourierSerializer,
    OrderSerializer,
    PublicDeliveryShipmentSerializer,
    ShippingMethodSerializer,
    CheckoutInputSerializer,
    OrderStatusUpdateSerializer,
    DeliveryShipmentSerializer,
    AdminOrderListSerializer,
    AdminOrderDetailSerializer,
    InternalOrderSummarySerializer,
)
from py_common.permissions import IsCourierOrAdmin, IsStaffOrAdmin as IsAdminOrStaffUser
from apps.orders.services import (
    CheckoutService,
    OrderStateTransitionError,
    expire_unpaid_orders,
    transition_order_status,
)
from apps.orders.client import ProductServiceClient, NotificationServiceClient
from apps.cart.views import get_or_create_cart, get_current_user_id

class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as e:
            db_status = f"unhealthy: {str(e)}"

        return Response({
            "service": "order-service",
            "status": "healthy" if db_status == "healthy" else "degraded",
            "database": db_status,
            "timestamp": timezone.now().isoformat()
        }, status=status.HTTP_200_OK if db_status == "healthy" else status.HTTP_503_SERVICE_UNAVAILABLE)

class ShippingMethodListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    queryset = ShippingMethod.objects.filter(is_active=True)
    serializer_class = ShippingMethodSerializer
    pagination_class = None

@method_decorator(transaction.non_atomic_requests, name="dispatch")
class CheckoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = CheckoutInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer_data = serializer.validated_data

        user_id = get_current_user_id(request)
        cart = None
        items_data = customer_data.get('items')

        if not items_data:
            cart = get_or_create_cart(request)
            selected_items = cart.items.filter(is_selected=True)
            if not selected_items.exists():
                return Response(
                    {"error": {"code": "EMPTY_CART", "message": "No selected items in bag to checkout."}},
                    status=status.HTTP_400_BAD_REQUEST
                )
            items_data = [
                {
                    'variant_id': ci.variant_id,
                    'quantity': ci.quantity,
                }
                for ci in selected_items
            ]

        order = CheckoutService.process_checkout(
            customer_data=customer_data,
            items_data=items_data,
            user_id=user_id,
            cart=cart,
        )

        pay_method = customer_data.get('payment_method', 'KHQR').upper()
        if pay_method == 'COD':
            from apps.orders.fulfillment import FulfillmentService
            FulfillmentService.create_shipment_for_order(order)
            order.refresh_from_db()

        response_data = {
            'order': OrderSerializer(order).data,
            'guest_access_token': order.guest_access_token,
            'message': 'Order created successfully.'
        }
        return Response(response_data, status=status.HTTP_201_CREATED)

class OrderListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = OrderSerializer

    def get_queryset(self):
        user_id = get_current_user_id(self.request)
        if user_id:
            return Order.objects.filter(user_id=user_id).prefetch_related('items')
        return Order.objects.none()

class OrderDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = OrderSerializer
    lookup_field = 'order_number'

    def get_queryset(self):
        user_id = get_current_user_id(self.request)
        token = (
            self.request.headers.get('X-Order-Token') or
            self.request.query_params.get('token') or
            self.request.headers.get('X-Session-Key')
        )

        # Authenticated users can retrieve their own orders (or orders matching token)
        if user_id:
            query = Q(user_id=user_id)
            if token:
                query |= Q(guest_access_token=token)
            return Order.objects.filter(query).prefetch_related('items')

        # Unauthenticated / guest users MUST supply the cryptographic guest_access_token
        if token:
            return Order.objects.filter(guest_access_token=token).prefetch_related('items')

        # Prevent enumeration / IDOR: unauthenticated requests without token get empty queryset -> 404
        return Order.objects.none()

from py_common.permissions import IsInternalService


class InternalOrderSummaryView(APIView):
    """Authoritative order financial summary for internal services (e.g. payment-service)."""

    permission_classes = [IsInternalService]

    def get(self, request, order_id):
        order = Order.objects.filter(id=order_id).first()
        if not order:
            return Response(
                {"error": {"code": "ORDER_NOT_FOUND", "message": "Order not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(InternalOrderSummarySerializer(order).data, status=status.HTTP_200_OK)


@method_decorator(transaction.non_atomic_requests, name="dispatch")
class InternalOrderStatusUpdateView(APIView):
    permission_classes = [IsInternalService]

    def patch(self, request, order_id):
        try:
            order = Order.objects.get(id=order_id)
        except Order.DoesNotExist:
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            updated = transition_order_status(
                order=order,
                new_status=data.get('status'),
                new_payment_status=data.get('payment_status'),
                changed_by_user_id=data.get('changed_by_user_id'),
                notes=data.get('notes', 'Internal service status update'),
            )
        except OrderStateTransitionError as exc:
            return Response(exc.to_response_payload(), status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(updated).data, status=status.HTTP_200_OK)


class InternalExpireUnpaidOrdersView(APIView):
    """Expire unpaid PENDING orders whose stock reservations timed out in product-service."""

    permission_classes = [IsInternalService]

    def post(self, request):
        reservation_ids = request.data.get("reservation_ids") or []
        order_references = request.data.get("order_references") or []
        if not isinstance(reservation_ids, list) or not isinstance(order_references, list):
            return Response(
                {"error": {"code": "INVALID_PAYLOAD", "message": "reservation_ids and order_references must be lists."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        expired_count = expire_unpaid_orders(
            reservation_ids=reservation_ids,
            order_references=order_references,
        )
        return Response({"expired_count": expired_count}, status=status.HTTP_200_OK)

class PublicDeliveryTrackingView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, tracking_number):
        query_val = tracking_number.strip()
        shipment = DeliveryShipment.objects.prefetch_related('timeline').filter(
            tracking_number__iexact=query_val
        ).first()

        if not shipment:
            return Response(
                {"error": {"code": "NOT_FOUND", "message": f"Tracking number '{tracking_number}' not found."}},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = PublicDeliveryShipmentSerializer(shipment)
        return Response(serializer.data, status=status.HTTP_200_OK)

class OrderDetailDeliveryView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        try:
            order = Order.objects.get(order_number=order_number)
        except Order.DoesNotExist:
            return Response(
                {"error": {"code": "NOT_FOUND", "message": "Order not found."}},
                status=status.HTTP_404_NOT_FOUND
            )

        user_id = get_current_user_id(request)
        token = request.headers.get('X-Order-Token') or request.query_params.get('token')
        if not (user_id and order.user_id == user_id) and token != order.guest_access_token:
            return Response(
                {"error": {"code": "FORBIDDEN", "message": "Access denied to order delivery information."}},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            shipment = order.shipment
        except DeliveryShipment.DoesNotExist:
            return Response(
                {"error": {"code": "NOT_DISPATCHED", "message": "Fulfillment not yet created for this order."}},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response(DeliveryShipmentSerializer(shipment).data, status=status.HTTP_200_OK)

class RiderLocationUpdateView(APIView):
    permission_classes = [IsCourierOrAdmin]

    def patch(self, request, tracking_number):
        try:
            shipment = DeliveryShipment.objects.get(tracking_number__iexact=tracking_number.strip())
        except DeliveryShipment.DoesNotExist:
            return Response(
                {"error": {"code": "NOT_FOUND", "message": "Shipment not found."}},
                status=status.HTTP_404_NOT_FOUND
            )

        lat = request.data.get('latitude')
        lng = request.data.get('longitude')
        heading = request.data.get('heading')
        speed = request.data.get('speed')

        if lat is None or lng is None:
            return Response({"error": "Latitude and longitude required."}, status=status.HTTP_400_BAD_REQUEST)

        shipment.current_lat = lat
        shipment.current_lng = lng
        if heading is not None:
            shipment.heading = heading
        if speed is not None:
            shipment.speed = speed

        # Transition status to OUT_FOR_DELIVERY if first live location ping
        if shipment.status in ['PENDING_DISPATCH', 'PACKED', 'PICKED_UP']:
            shipment.status = 'OUT_FOR_DELIVERY'
            shipment.order.status = 'SHIPPED'
            shipment.order.save(update_fields=['status', 'updated_at'])
            DeliveryTimelineEvent.objects.create(
                shipment=shipment,
                status='OUT_FOR_DELIVERY',
                title='Courier En Route with Live GPS',
                description=f'Rider {shipment.driver_name} is navigating with live coordinates.',
                location=shipment.destination_city
            )

        shipment.save(update_fields=['current_lat', 'current_lng', 'heading', 'speed', 'status', 'updated_at'])
        return Response(DeliveryShipmentSerializer(shipment).data, status=status.HTTP_200_OK)

class InternalShipmentStatusUpdateView(APIView):
    permission_classes = [IsInternalService]

    def patch(self, request, tracking_number):
        try:
            shipment = DeliveryShipment.objects.get(tracking_number__iexact=tracking_number.strip())
        except DeliveryShipment.DoesNotExist:
            return Response(
                {"error": {"code": "NOT_FOUND", "message": "Shipment not found."}},
                status=status.HTTP_404_NOT_FOUND
            )

        new_status = request.data.get('status')
        if not new_status or new_status not in dict(DeliveryShipment.STATUS_CHOICES):
            return Response(
                {"error": {"code": "INVALID_STATUS", "message": "Invalid shipment status."}},
                status=status.HTTP_400_BAD_REQUEST
            )

        shipment.status = new_status
        now = timezone.now()
        if new_status == 'DELIVERED':
            shipment.delivered_at = now
            shipment.order.status = 'DELIVERED'
            shipment.order.save(update_fields=['status', 'updated_at'])
        elif new_status == 'OUT_FOR_DELIVERY':
            shipment.order.status = 'SHIPPED'
            shipment.order.save(update_fields=['status', 'updated_at'])

        shipment.save(update_fields=['status', 'delivered_at', 'updated_at'])

        title = request.data.get('title') or f"Status updated to {new_status}"
        description = request.data.get('description', '')
        location = request.data.get('location', '')

        DeliveryTimelineEvent.objects.create(
            shipment=shipment,
            status=new_status,
            title=title,
            description=description,
            location=location,
            occurred_at=now
        )

        return Response(DeliveryShipmentSerializer(shipment).data, status=status.HTTP_200_OK)

class AdminOrderListView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request):
        qs = Order.objects.select_related('shipping_method').prefetch_related('items').all().order_by('-created_at')

        # Filters
        order_status = request.query_params.get('status')
        if order_status and order_status.upper() != 'ALL':
            qs = qs.filter(status=order_status.upper())

        payment_status = request.query_params.get('payment_status')
        if payment_status and payment_status.upper() != 'ALL':
            qs = qs.filter(payment_status=payment_status.upper())

        search = request.query_params.get('search')
        if search:
            search = search.strip()
            qs = qs.filter(
                Q(order_number__icontains=search) |
                Q(customer_name__icontains=search) |
                Q(customer_phone__icontains=search) |
                Q(customer_email__icontains=search)
            )

        limit = min(int(request.query_params.get('limit', 50)), 200)
        offset = int(request.query_params.get('offset', 0))
        total_count = qs.count()

        serializer = AdminOrderListSerializer(qs[offset:offset+limit], many=True)
        return Response({
            "count": total_count,
            "results": serializer.data
        }, status=status.HTTP_200_OK)

class AdminOrderDetailView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request, order_number):
        try:
            order = Order.objects.select_related('shipping_method').prefetch_related('items', 'status_history').get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = AdminOrderDetailSerializer(order)
        return Response(serializer.data, status=status.HTTP_200_OK)

@method_decorator(transaction.non_atomic_requests, name="dispatch")
class AdminOrderStatusUpdateView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def patch(self, request, order_number):
        try:
            order = Order.objects.get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            updated = transition_order_status(
                order=order,
                new_status=data.get('status'),
                new_payment_status=data.get('payment_status'),
                changed_by_user_id=getattr(request, 'admin_user_id', None),
                notes=data.get('notes', 'Admin dashboard status update'),
            )
        except OrderStateTransitionError as exc:
            return Response(exc.to_response_payload(), status=status.HTTP_400_BAD_REQUEST)
        return Response(AdminOrderDetailSerializer(updated).data, status=status.HTTP_200_OK)

class AdminDashboardStatsView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request):
        from django.db.models import Sum
        total_revenue = Order.objects.filter(payment_status='PAID').aggregate(Sum('total_usd'))['total_usd__sum'] or 0
        total_orders = Order.objects.count()
        pending_fulfillment = Order.objects.filter(status__in=['CONFIRMED', 'PROCESSING']).count()
        dispatched_count = Order.objects.filter(status='SHIPPED').count()

        recent_orders = Order.objects.select_related('shipping_method').order_by('-created_at')[:10]

        return Response({
            "total_revenue": float(total_revenue),
            "total_orders": total_orders,
            "pending_fulfillment_count": pending_fulfillment,
            "dispatched_count": dispatched_count,
            "recent_orders": AdminOrderListSerializer(recent_orders, many=True).data
        }, status=status.HTTP_200_OK)


class AdminShippingMethodViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrStaffUser]
    serializer_class = AdminShippingMethodSerializer
    queryset = ShippingMethod.objects.all().order_by("rate_usd", "name")
    lookup_field = "id"
    pagination_class = None

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.orders.exists():
            return Response(
                {
                    "error": {
                        "code": "SHIPPING_METHOD_IN_USE",
                        "message": "Cannot delete a shipping method linked to existing orders. Deactivate it instead.",
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        return super().destroy(request, *args, **kwargs)


class AdminCourierViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrStaffUser]
    serializer_class = CourierSerializer
    lookup_field = "id"
    pagination_class = None

    def get_queryset(self):
        qs = Courier.objects.annotate(
            active_shipments_agg=Count(
                "shipments",
                filter=~Q(shipments__status__in=["DELIVERED", "RETURNED"]),
                distinct=True,
            )
        ).order_by("name")

        status_filter = (self.request.query_params.get("status") or "").strip().upper()
        if status_filter and status_filter != "ALL":
            qs = qs.filter(status=status_filter)

        zone = (self.request.query_params.get("zone") or "").strip()
        if zone:
            qs = qs.filter(zone__icontains=zone)

        is_active = self.request.query_params.get("is_active")
        if is_active is not None and is_active != "":
            qs = qs.filter(is_active=(is_active.lower() in ("true", "1")))

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search) | Q(phone__icontains=search) | Q(plate_number__icontains=search)
            )
        return qs


class AdminShipmentAssignCourierView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def _assign(self, request, tracking_number):
        shipment = DeliveryShipment.objects.select_related("order").filter(
            tracking_number__iexact=tracking_number.strip()
        ).first()
        if not shipment:
            return Response(
                {"error": {"code": "NOT_FOUND", "message": "Shipment not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = AssignCourierSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        courier_id = serializer.validated_data["courier_id"]
        next_shipment_status = serializer.validated_data["status"]

        courier = Courier.objects.filter(id=courier_id, is_active=True).first()
        if not courier:
            return Response(
                {"error": {"code": "COURIER_NOT_FOUND", "message": "Active courier not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        now = timezone.now()
        with transaction.atomic():
            shipment.courier = courier
            shipment.driver_name = courier.name
            shipment.driver_phone = courier.phone
            shipment.vehicle_info = (
                f"{courier.vehicle_type} ({courier.plate_number})"
                if courier.plate_number
                else courier.vehicle_type
            )
            shipment.status = next_shipment_status
            if not shipment.dispatched_at and next_shipment_status in ("PICKED_UP", "OUT_FOR_DELIVERY"):
                shipment.dispatched_at = now
            shipment.save(
                update_fields=[
                    "courier",
                    "driver_name",
                    "driver_phone",
                    "vehicle_info",
                    "status",
                    "dispatched_at",
                    "updated_at",
                ]
            )

            courier.status = "ON_DELIVERY"
            courier.save(update_fields=["status", "updated_at"])

            DeliveryTimelineEvent.objects.create(
                shipment=shipment,
                status=next_shipment_status,
                title=f"Assigned to Courier {courier.name}",
                description=f"Courier {courier.name} ({courier.vehicle_type}) assigned for delivery.",
                location=courier.zone,
                occurred_at=now,
            )

        shipment.refresh_from_db()
        return Response(DeliveryShipmentSerializer(shipment).data, status=status.HTTP_200_OK)

    def post(self, request, tracking_number):
        return self._assign(request, tracking_number)

    def patch(self, request, tracking_number):
        return self._assign(request, tracking_number)


class AdminAnalyticsTrajectoryView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request):
        range_param = request.query_params.get("range", "30d")
        return Response(get_revenue_trajectory(range_param=range_param), status=status.HTTP_200_OK)


class AdminAnalyticsBreakdownView(APIView):
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request):
        range_param = request.query_params.get("range", "30d")
        return Response(get_sales_breakdown(range_param=range_param), status=status.HTTP_200_OK)


