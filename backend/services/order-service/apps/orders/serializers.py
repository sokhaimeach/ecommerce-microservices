from rest_framework import serializers
from apps.orders.models import (
    Courier,
    Order,
    OrderItem,
    ShippingMethod,
    OrderStatusHistory,
    DeliveryShipment,
    DeliveryTimelineEvent,
)
from apps.orders.services import get_allowed_next_statuses


def mask_phone_number(phone: str) -> str:
    raw = (phone or "").strip()
    if len(raw) <= 6:
        return "***" if raw else ""
    return f"{raw[:3]} *** {raw[-3:]}"


def mask_street_address(street: str, city: str = "") -> str:
    city_clean = (city or "").strip()
    if city_clean:
        return f"***, {city_clean}"
    return "***" if street else ""


class ShippingMethodSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingMethod
        fields = ['id', 'code', 'name', 'rate_usd', 'estimated_delivery_days']


class AdminShippingMethodSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingMethod
        fields = [
            'id',
            'code',
            'name',
            'rate_usd',
            'estimated_delivery_days',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class CourierSerializer(serializers.ModelSerializer):
    active_shipments_count = serializers.SerializerMethodField()

    class Meta:
        model = Courier
        fields = [
            'id',
            'user_id',
            'name',
            'phone',
            'vehicle_type',
            'plate_number',
            'zone',
            'status',
            'is_active',
            'current_lat',
            'current_lng',
            'active_shipments_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'active_shipments_count', 'created_at', 'updated_at']

    def get_active_shipments_count(self, obj) -> int:
        if hasattr(obj, 'active_shipments_agg'):
            return obj.active_shipments_agg
        return obj.shipments.exclude(status__in=['DELIVERED', 'RETURNED']).count()


class AssignCourierSerializer(serializers.Serializer):
    courier_id = serializers.IntegerField(min_value=1)
    status = serializers.ChoiceField(
        choices=['PACKED', 'PICKED_UP', 'OUT_FOR_DELIVERY'],
        required=False,
        default='PACKED',
    )

class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            'id',
            'variant_id',
            'product_title',
            'sku',
            'size',
            'color',
            'unit_price',
            'quantity',
            'line_total',
        ]

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    shipping_method = ShippingMethodSerializer(read_only=True)

    class Meta:
        model = Order
        fields = [
            'id',
            'order_number',
            'user_id',
            'stock_reservation_id',
            'customer_name',
            'customer_email',
            'customer_phone',
            'customer_telegram',
            'city_province',
            'khan_district',
            'sangkat_commune',
            'street_address',
            'landmark',
            'shipping_method',
            'shipping_cost',
            'subtotal',
            'tax',
            'total_usd',
            'total_khr',
            'status',
            'payment_method',
            'payment_status',
            'tracking_number',
            'order_notes',
            'items',
            'created_at',
        ]

class CheckoutItemInputSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1)

class CheckoutInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=32)
    telegram = serializers.CharField(max_length=64, required=False, allow_blank=True)
    city_province = serializers.CharField(max_length=100)
    khan_district = serializers.CharField(max_length=100, required=False, allow_blank=True)
    sangkat_commune = serializers.CharField(max_length=100, required=False, allow_blank=True)
    street_address = serializers.CharField(max_length=255)
    landmark = serializers.CharField(max_length=255, required=False, allow_blank=True)
    shipping_method = serializers.CharField(max_length=40, default='phnom_penh_express')
    payment_method = serializers.CharField(max_length=20, default='KHQR')
    order_notes = serializers.CharField(required=False, allow_blank=True)
    items = CheckoutItemInputSerializer(many=True, required=False)

class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.STATUS_CHOICES, required=False)
    payment_status = serializers.ChoiceField(choices=Order.PAYMENT_STATUS_CHOICES, required=False)
    notes = serializers.CharField(required=False, allow_blank=True, default='')
    changed_by_user_id = serializers.IntegerField(required=False, allow_null=True, default=None)

class DeliveryTimelineEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryTimelineEvent
        fields = ['id', 'status', 'title', 'description', 'location', 'occurred_at']

class DeliveryShipmentSerializer(serializers.ModelSerializer):
    timeline = DeliveryTimelineEventSerializer(many=True, read_only=True)
    order_number = serializers.CharField(source='order.order_number', read_only=True)

    class Meta:
        model = DeliveryShipment
        fields = [
            'id',
            'order_number',
            'tracking_number',
            'courier',
            'courier_name',
            'courier_phone',
            'driver_name',
            'driver_phone',
            'vehicle_info',
            'status',
            'shipping_method_code',
            'destination_city',
            'destination_address',
            'recipient_name',
            'recipient_phone',
            'origin_lat',
            'origin_lng',
            'dest_lat',
            'dest_lng',
            'current_lat',
            'current_lng',
            'heading',
            'speed',
            'estimated_delivery_at',
            'dispatched_at',
            'delivered_at',
            'timeline',
            'created_at',
            'updated_at',
        ]


class PublicDeliveryShipmentSerializer(DeliveryShipmentSerializer):
    recipient_phone = serializers.SerializerMethodField()
    destination_address = serializers.SerializerMethodField()

    def get_recipient_phone(self, obj) -> str:
        return mask_phone_number(obj.recipient_phone)

    def get_destination_address(self, obj) -> str:
        return mask_street_address(obj.destination_address, obj.destination_city)

class AdminOrderListSerializer(serializers.ModelSerializer):
    items_count = serializers.IntegerField(source='items.count', read_only=True)
    shipping_method_name = serializers.CharField(source='shipping_method.name', read_only=True)

    class Meta:
        model = Order
        fields = [
            'id',
            'order_number',
            'customer_name',
            'customer_email',
            'customer_phone',
            'city_province',
            'total_usd',
            'total_khr',
            'status',
            'payment_status',
            'shipping_method_name',
            'items_count',
            'created_at',
        ]

class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ['id', 'from_status', 'to_status', 'changed_by_user_id', 'notes', 'created_at']

class AdminOrderDetailSerializer(OrderSerializer):
    shipment = DeliveryShipmentSerializer(read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    allowed_next_statuses = serializers.SerializerMethodField()

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ['shipment', 'status_history', 'allowed_next_statuses', 'updated_at']

    def get_allowed_next_statuses(self, obj) -> list:
        return get_allowed_next_statuses(obj.status)


class InternalOrderSummarySerializer(serializers.ModelSerializer):
    order_id = serializers.UUIDField(source='id', read_only=True)
    currency = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'order_id',
            'order_number',
            'user_id',
            'status',
            'payment_status',
            'subtotal',
            'shipping_cost',
            'tax',
            'total_usd',
            'total_khr',
            'currency',
            'stock_reservation_id',
            'customer_name',
            'customer_email',
            'customer_phone',
            'created_at',
        ]

    def get_currency(self, obj) -> str:
        return 'USD'


