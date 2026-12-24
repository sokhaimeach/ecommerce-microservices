from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.orders.views import (
    AdminAnalyticsBreakdownView,
    AdminAnalyticsTrajectoryView,
    AdminCourierViewSet,
    AdminDashboardStatsView,
    AdminOrderDetailView,
    AdminOrderListView,
    AdminOrderStatusUpdateView,
    AdminShipmentAssignCourierView,
    AdminShippingMethodViewSet,
    CheckoutView,
    HealthCheckView,
    InternalExpireUnpaidOrdersView,
    InternalOrderStatusUpdateView,
    InternalOrderSummaryView,
    InternalShipmentStatusUpdateView,
    OrderDetailDeliveryView,
    OrderDetailView,
    OrderListView,
    PublicDeliveryTrackingView,
    RiderLocationUpdateView,
    ShippingMethodListView,
)

admin_router = DefaultRouter()
admin_router.register(r"shipping-methods", AdminShippingMethodViewSet, basename="admin-shipping-methods")
admin_router.register(r"couriers", AdminCourierViewSet, basename="admin-couriers")

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    # Admin Order, Settings, Analytics & Courier routes (registered BEFORE <str:order_number>!)
    path("api/v1/orders/admin/", AdminOrderListView.as_view(), name="admin-order-list"),
    path("api/v1/orders/admin/stats/", AdminDashboardStatsView.as_view(), name="admin-dashboard-stats"),
    path("api/v1/orders/admin/analytics/trajectory/", AdminAnalyticsTrajectoryView.as_view(), name="admin-analytics-trajectory"),
    path("api/v1/orders/admin/analytics/breakdown/", AdminAnalyticsBreakdownView.as_view(), name="admin-analytics-breakdown"),
    path("api/v1/orders/admin/shipments/<str:tracking_number>/assign/", AdminShipmentAssignCourierView.as_view(), name="admin-shipment-assign"),
    path("api/v1/orders/admin/", include(admin_router.urls)),
    path("api/v1/orders/admin/<str:order_number>/", AdminOrderDetailView.as_view(), name="admin-order-detail"),
    path("api/v1/orders/admin/<str:order_number>/status/", AdminOrderStatusUpdateView.as_view(), name="admin-order-status-update"),
    # Public / Customer Order & Tracking routes
    path("api/v1/orders/shipping-methods/", ShippingMethodListView.as_view(), name="shipping-methods"),
    path("api/v1/orders/checkout/", CheckoutView.as_view(), name="order-checkout"),
    path("api/v1/orders/", OrderListView.as_view(), name="order-list"),
    path("api/v1/orders/tracking/<str:tracking_number>/", PublicDeliveryTrackingView.as_view(), name="public-delivery-tracking"),
    path("api/v1/orders/tracking/<str:tracking_number>/location/", RiderLocationUpdateView.as_view(), name="rider-location-update"),
    path("api/v1/orders/<str:order_number>/", OrderDetailView.as_view(), name="order-detail"),
    path("api/v1/orders/<str:order_number>/delivery/", OrderDetailDeliveryView.as_view(), name="order-detail-delivery"),
    # Internal service routes
    path("internal/orders/expire-unpaid/", InternalExpireUnpaidOrdersView.as_view(), name="internal-order-expire-unpaid"),
    path("internal/orders/<uuid:order_id>/summary/", InternalOrderSummaryView.as_view(), name="internal-order-summary"),
    path("internal/orders/<uuid:order_id>/status/", InternalOrderStatusUpdateView.as_view(), name="internal-order-status-update"),
    path("internal/orders/shipments/<str:tracking_number>/status/", InternalShipmentStatusUpdateView.as_view(), name="internal-shipment-status-update"),
]
