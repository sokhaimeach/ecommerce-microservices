from django.urls import path
from apps.payments.views import (
    AdminPaymentDetailView,
    AdminPaymentListView,
    AdminPaymentReconcileView,
    AdminPaymentStatsView,
    BakongWebhookView,
    HealthCheckView,
    KHQRGenerateView,
    PaymentCallbackView,
    PaymentCreateView,
    PaymentDetailView,
    PaymentOrderByUUIDView,
    PaymentSandboxConfirmView,
    PaymentVerifyView,
)

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),

    # Public / Checkout Payment APIs
    path('api/v1/payments/', PaymentCreateView.as_view(), name='payment-create'),
    path('api/v1/payments/khqr/generate/', KHQRGenerateView.as_view(), name='khqr-generate'),
    path('api/v1/payments/webhooks/bakong/', BakongWebhookView.as_view(), name='bakong-webhook'),
    path('api/v1/payments/order/<uuid:order_id>/', PaymentOrderByUUIDView.as_view(), name='payment-order'),

    # Admin Payment Management APIs (IsStaffOrAdmin)
    path('api/v1/payments/admin/', AdminPaymentListView.as_view(), name='admin-payment-list'),
    path('api/v1/payments/admin/stats/', AdminPaymentStatsView.as_view(), name='admin-payment-stats'),
    path('api/v1/payments/admin/<uuid:id>/', AdminPaymentDetailView.as_view(), name='admin-payment-detail'),
    path(
        'api/v1/payments/admin/<uuid:id>/reconcile/',
        AdminPaymentReconcileView.as_view(),
        name='admin-payment-reconcile',
    ),

    # Payment-specific operations (UUID routes after static prefixes)
    path('api/v1/payments/<uuid:id>/', PaymentDetailView.as_view(), name='payment-detail'),
    path('api/v1/payments/<uuid:id>/status/', PaymentDetailView.as_view(), name='payment-status'),
    path('api/v1/payments/<uuid:id>/verify/', PaymentVerifyView.as_view(), name='payment-verify'),
    path(
        'api/v1/payments/<uuid:id>/sandbox-confirm/',
        PaymentSandboxConfirmView.as_view(),
        name='payment-sandbox-confirm',
    ),

    # Internal S2S callback (protected by IsInternalService)
    path('internal/payments/callback/', PaymentCallbackView.as_view(), name='internal-payment-callback'),
]
