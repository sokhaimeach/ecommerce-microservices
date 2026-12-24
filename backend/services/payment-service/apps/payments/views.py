from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import connection, transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from django.utils.dateparse import parse_date
from py_common.permissions import IsInternalService, IsStaffOrAdmin
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.payments.client import (
    BakongAPIError,
    BakongClient,
    BakongConfigurationError,
    OrderServiceClient,
    OrderServiceUnavailableError,
    verify_bakong_webhook_signature,
)
from apps.payments.khqr import generate_khqr_md5, generate_khqr_payload
from apps.payments.models import Payment, PaymentTransaction
from apps.payments.serializers import (
    AdminPaymentDetailSerializer,
    AdminPaymentListSerializer,
    AdminPaymentReconcileSerializer,
    CreatePaymentSerializer,
    PaymentDetailSerializer,
)
from apps.payments.services import (
    PaymentStateError,
    complete_payment,
    fail_payment,
    is_sandbox_enabled,
    refund_payment,
)

KHQR_INTENT_TTL_MINUTES = 15


def _extract_staff_actor(request) -> dict:
    user = getattr(request, 'user', None)
    return {
        'user_id': getattr(request, 'admin_user_id', getattr(user, 'id', None)),
        'email': getattr(request, 'admin_email', getattr(user, 'email', '')),
    }


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as e:
            db_status = f"unhealthy: {str(e)}"

        return Response(
            {
                "service": "payment-service",
                "status": "healthy" if db_status == "healthy" else "degraded",
                "database": db_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK if db_status == "healthy" else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class PaymentCreateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = CreatePaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        order_id = data['order_id']
        payment_method = data['payment_method']

        # 1. Fetch authoritative order totals OUTSIDE any DB transaction
        try:
            order_summary = OrderServiceClient.get_order_summary(str(order_id))
        except OrderServiceUnavailableError as exc:
            return Response(
                {"error": {"code": "ORDER_SERVICE_UNAVAILABLE", "message": str(exc)}},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if not order_summary:
            return Response(
                {"error": {"code": "ORDER_NOT_FOUND", "message": "Order not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        if str(order_summary.get('payment_status', '')).upper() == 'PAID':
            return Response(
                {"error": {"code": "ALREADY_PAID", "message": "Order is already paid."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if str(order_summary.get('status', '')).upper() == 'CANCELLED':
            return Response(
                {"error": {"code": "ORDER_CANCELLED", "message": "Cannot create payment for a cancelled order."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order_number = str(order_summary.get('order_number') or '')
        try:
            amount_usd = Decimal(str(order_summary['total_usd']))
            amount_khr = int(order_summary.get('total_khr') or 0)
        except Exception:
            return Response(
                {"error": {"code": "INVALID_ORDER_TOTAL", "message": "Authoritative order total is invalid."}},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if amount_usd <= Decimal('0.00'):
            return Response(
                {"error": {"code": "INVALID_AMOUNT", "message": "Order total must be greater than zero."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        with transaction.atomic():
            # 2. Reject if already paid in payment_db
            completed_payment = Payment.objects.filter(
                order_id=order_id,
                status='COMPLETED',
            ).first()
            if completed_payment:
                return Response(
                    {"error": {"code": "ALREADY_PAID", "message": "Order is already paid."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # 3. Reuse existing non-expired pending payment intent (idempotency)
            existing_pending = Payment.objects.filter(
                order_id=order_id,
                status='PENDING',
            ).first()
            if existing_pending:
                is_expired = bool(existing_pending.expires_at and existing_pending.expires_at <= now)
                if not is_expired and existing_pending.payment_method == payment_method:
                    return Response(PaymentDetailSerializer(existing_pending).data, status=status.HTTP_200_OK)
                if is_expired:
                    existing_pending.status = 'FAILED'
                    existing_pending.save(update_fields=['status', 'updated_at'])
                    PaymentTransaction.objects.create(
                        payment=existing_pending,
                        action='EXPIRED',
                        raw_data={'reason': 'KHQR intent expired prior to retry.'},
                    )
                else:
                    return Response(PaymentDetailSerializer(existing_pending).data, status=status.HTTP_200_OK)

            expires_at = (
                now + timedelta(minutes=KHQR_INTENT_TTL_MINUTES)
                if payment_method == 'KHQR'
                else None
            )

            payment = Payment.objects.create(
                order_id=order_id,
                order_number=order_number,
                payment_method=payment_method,
                amount_usd=amount_usd,
                amount_khr=amount_khr,
                status='PENDING',
                expires_at=expires_at,
            )

            if payment_method == 'KHQR':
                bakong_account = getattr(settings, 'BAKONG_ACCOUNT_ID', 'clothes@abaa')
                merchant_name = getattr(settings, 'BAKONG_MERCHANT_NAME', 'Clothes Apparel Co')
                merchant_city = getattr(settings, 'BAKONG_MERCHANT_CITY', 'Phnom Penh')
                phone_number = getattr(settings, 'BAKONG_PHONE_NUMBER', '')

                payload = generate_khqr_payload(
                    bakong_account_id=bakong_account,
                    merchant_name=merchant_name,
                    merchant_city=merchant_city,
                    amount=amount_usd,
                    currency='USD',
                    bill_number=order_number or str(order_id)[:8],
                    store_label=merchant_name,
                    phone_number=phone_number,
                )
                md5_hash = generate_khqr_md5(payload)
                payment.khqr_payload = payload
                payment.khqr_md5 = md5_hash
                payment.transaction_reference = md5_hash
                payment.save(update_fields=['khqr_payload', 'khqr_md5', 'transaction_reference'])

            PaymentTransaction.objects.create(
                payment=payment,
                action='CREATED',
                raw_data={
                    'method': payment_method,
                    'amount_usd': str(amount_usd),
                    'amount_khr': amount_khr,
                    'order_number': order_number,
                },
            )

        return Response(PaymentDetailSerializer(payment).data, status=status.HTTP_201_CREATED)


class PaymentDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.AllowAny]
    queryset = Payment.objects.all()
    serializer_class = PaymentDetailSerializer
    lookup_field = 'id'


class PaymentOrderByUUIDView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_id):
        payment = Payment.objects.filter(order_id=order_id).first()
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "Payment for specified order not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(PaymentDetailSerializer(payment).data, status=status.HTTP_200_OK)


class PaymentVerifyView(APIView):
    """
    Authoritatively verify KHQR payment settlement against NBC Bakong OpenAPI (`check_transaction_by_md5`).
    Never marks an unconfirmed KHQR intent as COMPLETED.
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request, id):
        payment = Payment.objects.filter(id=id).first()
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "Payment not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Idempotency check: if already completed, return without duplicate transitions
        if payment.status == 'COMPLETED':
            return Response(
                {
                    'status': 'SUCCESS',
                    'paid': True,
                    'payment': PaymentDetailSerializer(payment).data,
                    'message': 'Payment already verified and completed.',
                },
                status=status.HTTP_200_OK,
            )

        if payment.payment_method != 'KHQR':
            return Response(
                {
                    "error": {
                        "code": "INVALID_PAYMENT_METHOD",
                        "message": "Only KHQR payments can be verified against Bakong.",
                    }
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if payment.status in ('FAILED', 'REFUNDED'):
            return Response(
                {
                    "error": {
                        "code": "INVALID_PAYMENT_STATE",
                        "message": f"Cannot verify payment in '{payment.status}' status.",
                    }
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not payment.khqr_md5:
            return Response(
                {"error": {"code": "MISSING_KHQR_MD5", "message": "Payment has no KHQR MD5 hash to verify."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            result = BakongClient.check_transaction_by_md5(payment.khqr_md5)
        except BakongConfigurationError as exc:
            return Response(
                {"error": {"code": "BAKONG_NOT_CONFIGURED", "message": str(exc)}},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except BakongAPIError as exc:
            return Response(
                {"error": {"code": "BAKONG_UPSTREAM_ERROR", "message": str(exc)}},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        PaymentTransaction.objects.create(
            payment=payment,
            action='BAKONG_CHECK',
            raw_data=result['raw'],
        )

        if not result['paid']:
            return Response(
                {
                    'status': 'PENDING',
                    'paid': False,
                    'payment': PaymentDetailSerializer(payment).data,
                    'message': result['message'] or 'Payment has not been settled with Bakong yet.',
                },
                status=status.HTTP_200_OK,
            )

        payment, _ = complete_payment(
            payment.id,
            action='CONFIRMED',
            raw_data=result['raw'],
        )
        return Response(
            {
                'status': 'SUCCESS',
                'paid': True,
                'payment': PaymentDetailSerializer(payment).data,
                'message': 'Payment verified with Bakong and Order Service notified.',
            },
            status=status.HTTP_200_OK,
        )


class PaymentSandboxConfirmView(APIView):
    """
    Local/dev test-mode confirmation endpoint.
    Strictly returns 404 when PAYMENT_SANDBOX_ENABLED=False or DJANGO_ENV is production.
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request, id):
        if not is_sandbox_enabled():
            return Response(
                {"error": {"code": "NOT_FOUND", "message": "Endpoint not available."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        payment = Payment.objects.filter(id=id).first()
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "Payment not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            payment, newly_completed = complete_payment(
                payment.id,
                action='SANDBOX_CONFIRMED',
                raw_data={'mode': 'sandbox', 'payload': request.data or {}},
            )
        except PaymentStateError as exc:
            return Response(
                {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                'status': 'SUCCESS',
                'paid': True,
                'payment': PaymentDetailSerializer(payment).data,
                'message': (
                    'Sandbox payment confirmed and Order Service notified.'
                    if newly_completed
                    else 'Payment already verified and completed.'
                ),
            },
            status=status.HTTP_200_OK,
        )


class BakongWebhookView(APIView):
    """
    External Bakong webhook endpoint (`POST /api/v1/payments/webhooks/bakong/`).
    Protected by constant-time HMAC-SHA256 signature verification (`X-Bakong-Signature`).
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        webhook_secret = str(getattr(settings, 'BAKONG_WEBHOOK_SECRET', '') or '').strip()
        if not webhook_secret:
            return Response(
                {
                    "error": {
                        "code": "WEBHOOK_NOT_CONFIGURED",
                        "message": "Bakong webhook secret is not configured.",
                    }
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        signature = request.headers.get('X-Bakong-Signature') or request.headers.get('X-Signature')
        if not verify_bakong_webhook_signature(request.body, signature, webhook_secret):
            return Response(
                {
                    "error": {
                        "code": "INVALID_WEBHOOK_SIGNATURE",
                        "message": "Invalid or missing webhook signature.",
                    }
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        md5_hash = (
            request.data.get('md5')
            or request.data.get('khqr_md5')
            or request.data.get('transaction_reference')
        )
        if not md5_hash:
            return Response(
                {"error": {"code": "MISSING_REFERENCE", "message": "Missing md5 or transaction_reference."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = (
            Payment.objects.filter(transaction_reference=md5_hash).first()
            or Payment.objects.filter(khqr_md5=md5_hash).first()
        )
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "No matching payment record found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        incoming_status = str(request.data.get('status', 'SUCCESS')).strip().upper()
        response_code = request.data.get('responseCode')

        if incoming_status in ('FAILED', 'EXPIRED', 'CANCELLED'):
            try:
                payment, _ = fail_payment(
                    payment.id,
                    action='WEBHOOK_FAILED',
                    raw_data=dict(request.data),
                )
            except PaymentStateError:
                pass
            return Response({"status": payment.status, "message": "Webhook processed."}, status=status.HTTP_200_OK)

        is_success_signal = incoming_status in ('SUCCESS', 'COMPLETED', 'PAID') or response_code == 0
        if not is_success_signal:
            PaymentTransaction.objects.create(
                payment=payment,
                action='WEBHOOK_IGNORED',
                raw_data=dict(request.data),
            )
            return Response({"status": payment.status, "message": "Webhook recorded."}, status=status.HTTP_200_OK)

        try:
            payment, newly_completed = complete_payment(
                payment.id,
                action='WEBHOOK',
                raw_data=dict(request.data),
            )
        except PaymentStateError as exc:
            return Response(
                {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "status": "SUCCESS",
                "message": (
                    "Webhook processed."
                    if newly_completed
                    else "Webhook already processed (idempotent)."
                ),
            },
            status=status.HTTP_200_OK,
        )


class PaymentCallbackView(APIView):
    """Internal S2S payment callback (restricted to X-Internal-Service-Key)."""

    permission_classes = [IsInternalService]

    def post(self, request):
        md5_hash = (
            request.data.get('md5')
            or request.data.get('khqr_md5')
            or request.data.get('transaction_reference')
        )
        if not md5_hash:
            return Response(
                {"error": {"code": "MISSING_REFERENCE", "message": "Missing md5 or transaction_reference in callback."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = (
            Payment.objects.filter(transaction_reference=md5_hash).first()
            or Payment.objects.filter(khqr_md5=md5_hash).first()
        )
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "No matching payment record found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            payment, newly_completed = complete_payment(
                payment.id,
                action='CALLBACK_VERIFIED',
                raw_data=dict(request.data),
            )
        except PaymentStateError as exc:
            return Response(
                {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "status": "SUCCESS",
                "message": (
                    "Callback processed."
                    if newly_completed
                    else "Callback already processed (idempotent)."
                ),
            },
            status=status.HTTP_200_OK,
        )


class KHQRGenerateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        amount = request.data.get('amount')
        currency = str(request.data.get('currency', 'USD')).upper()
        bill_number = str(request.data.get('bill_number', 'TEST-BILL'))

        if amount is None or str(amount).strip() == '':
            return Response(
                {"error": {"code": "INVALID_AMOUNT", "message": "Amount is required."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        bakong_account = getattr(settings, 'BAKONG_ACCOUNT_ID', 'clothes@abaa')
        merchant_name = getattr(settings, 'BAKONG_MERCHANT_NAME', 'Clothes Apparel Co')
        merchant_city = getattr(settings, 'BAKONG_MERCHANT_CITY', 'Phnom Penh')

        try:
            payload = generate_khqr_payload(
                bakong_account_id=bakong_account,
                merchant_name=merchant_name,
                merchant_city=merchant_city,
                amount=amount,
                currency=currency,
                bill_number=bill_number,
                store_label=merchant_name,
            )
        except ValueError as exc:
            return Response(
                {"error": {"code": "INVALID_AMOUNT", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        md5_hash = generate_khqr_md5(payload)

        return Response(
            {
                'qr_payload': payload,
                'md5': md5_hash,
                'bakong_account': bakong_account,
                'currency': currency,
                'amount': str(amount),
            },
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Admin Payment Management APIs (IsStaffOrAdmin)
# ---------------------------------------------------------------------------


class AdminPaymentListView(generics.ListAPIView):
    """Paginated payment ledger for Admin Payment Management (`/payments`)."""

    permission_classes = [IsStaffOrAdmin]
    serializer_class = AdminPaymentListSerializer

    def get_queryset(self):
        qs = Payment.objects.annotate(transaction_count=Count('transactions')).order_by('-created_at')

        status_param = self.request.query_params.get('status', '').strip()
        if status_param:
            statuses = [s.strip().upper() for s in status_param.split(',') if s.strip()]
            if statuses:
                qs = qs.filter(status__in=statuses)

        method_param = self.request.query_params.get('payment_method', '').strip()
        if method_param:
            methods = [m.strip().upper() for m in method_param.split(',') if m.strip()]
            if methods:
                qs = qs.filter(payment_method__in=methods)

        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search)
                | Q(transaction_reference__icontains=search)
                | Q(khqr_md5__icontains=search)
            )

        start_date = parse_date(self.request.query_params.get('start_date', '').strip())
        if start_date:
            qs = qs.filter(created_at__date__gte=start_date)

        end_date = parse_date(self.request.query_params.get('end_date', '').strip())
        if end_date:
            qs = qs.filter(created_at__date__lte=end_date)

        return qs


class AdminPaymentStatsView(APIView):
    """Real PostgreSQL payment KPI aggregations for Admin Dashboard & Payment Management."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        now = timezone.now()
        qs = Payment.objects.all()

        settled_khqr = qs.filter(payment_method='KHQR', status='COMPLETED').aggregate(
            total_usd=Sum('amount_usd'),
            total_khr=Sum('amount_khr'),
            count=Count('id'),
        )
        pending_cod = qs.filter(payment_method='COD', status='PENDING').aggregate(
            total_usd=Sum('amount_usd'),
            total_khr=Sum('amount_khr'),
            count=Count('id'),
        )
        settled_cod = qs.filter(payment_method='COD', status='COMPLETED').aggregate(
            total_usd=Sum('amount_usd'),
            total_khr=Sum('amount_khr'),
            count=Count('id'),
        )
        refunded = qs.filter(status='REFUNDED').aggregate(
            total_usd=Sum('amount_usd'),
            total_khr=Sum('amount_khr'),
            count=Count('id'),
        )
        total_revenue = qs.filter(status='COMPLETED').aggregate(
            total_usd=Sum('amount_usd'),
            total_khr=Sum('amount_khr'),
            count=Count('id'),
        )

        pending_khqr_count = qs.filter(payment_method='KHQR', status='PENDING').count()
        expired_khqr_count = qs.filter(
            payment_method='KHQR',
            status='PENDING',
            expires_at__isnull=False,
            expires_at__lte=now,
        ).count()
        failed_count = qs.filter(status='FAILED').count()

        def _fmt_usd(val) -> str:
            return str((val if val is not None else Decimal('0.00')).quantize(Decimal('0.01')))

        return Response(
            {
                'total_payments': qs.count(),
                'total_revenue_usd': _fmt_usd(total_revenue['total_usd']),
                'total_revenue_khr': int(total_revenue['total_khr'] or 0),
                'settled_count': total_revenue['count'] or 0,
                'total_settled_khqr_usd': _fmt_usd(settled_khqr['total_usd']),
                'total_settled_khqr_khr': int(settled_khqr['total_khr'] or 0),
                'settled_khqr_count': settled_khqr['count'] or 0,
                'pending_cod_usd': _fmt_usd(pending_cod['total_usd']),
                'pending_cod_khr': int(pending_cod['total_khr'] or 0),
                'pending_cod_count': pending_cod['count'] or 0,
                'settled_cod_usd': _fmt_usd(settled_cod['total_usd']),
                'settled_cod_khr': int(settled_cod['total_khr'] or 0),
                'settled_cod_count': settled_cod['count'] or 0,
                'pending_khqr_count': pending_khqr_count,
                'expired_khqr_count': expired_khqr_count,
                'failed_count': failed_count,
                'refunded_usd': _fmt_usd(refunded['total_usd']),
                'refunded_khr': int(refunded['total_khr'] or 0),
                'refunded_count': refunded['count'] or 0,
            },
            status=status.HTTP_200_OK,
        )


class AdminPaymentDetailView(generics.RetrieveAPIView):
    """Full payment detail with immutable PaymentTransaction audit timeline."""

    permission_classes = [IsStaffOrAdmin]
    queryset = Payment.objects.prefetch_related('transactions').all()
    serializer_class = AdminPaymentDetailSerializer
    lookup_field = 'id'


class AdminPaymentReconcileView(APIView):
    """
    Staff payment reconciliation endpoint (`POST /api/v1/payments/admin/<id>/reconcile/`).
    Supports: REVERIFY_KHQR, MARK_COD_COLLECTED, MARK_REFUNDED, MARK_FAILED.
    """

    permission_classes = [IsStaffOrAdmin]

    def post(self, request, id):
        payment = Payment.objects.filter(id=id).first()
        if not payment:
            return Response(
                {"error": {"code": "PAYMENT_NOT_FOUND", "message": "Payment not found."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = AdminPaymentReconcileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data['action']
        notes = serializer.validated_data.get('notes', '')
        reference = serializer.validated_data.get('reference', '')
        actor = _extract_staff_actor(request)

        if action == 'REVERIFY_KHQR':
            if payment.payment_method != 'KHQR':
                return Response(
                    {"error": {"code": "INVALID_ACTION", "message": "REVERIFY_KHQR only applies to KHQR payments."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if payment.status == 'COMPLETED':
                payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
                return Response(
                    {
                        'status': 'SUCCESS',
                        'reconciled': False,
                        'payment': AdminPaymentDetailSerializer(payment).data,
                        'message': 'Payment is already completed.',
                    },
                    status=status.HTTP_200_OK,
                )
            if not payment.khqr_md5:
                return Response(
                    {"error": {"code": "MISSING_KHQR_MD5", "message": "Payment has no KHQR MD5 hash."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                result = BakongClient.check_transaction_by_md5(payment.khqr_md5)
            except BakongConfigurationError as exc:
                return Response(
                    {"error": {"code": "BAKONG_NOT_CONFIGURED", "message": str(exc)}},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except BakongAPIError as exc:
                return Response(
                    {"error": {"code": "BAKONG_UPSTREAM_ERROR", "message": str(exc)}},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            PaymentTransaction.objects.create(
                payment=payment,
                action='ADMIN_BAKONG_CHECK',
                raw_data={'actor': actor, 'notes': notes, 'bakong': result['raw']},
            )
            if not result['paid']:
                payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
                return Response(
                    {
                        'status': 'PENDING',
                        'reconciled': False,
                        'payment': AdminPaymentDetailSerializer(payment).data,
                        'message': result['message'] or 'Bakong has not confirmed settlement yet.',
                    },
                    status=status.HTTP_200_OK,
                )

            payment, _ = complete_payment(
                payment.id,
                action='ADMIN_KHQR_CONFIRMED',
                raw_data={'actor': actor, 'notes': notes, 'bakong': result['raw']},
            )
            payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
            return Response(
                {
                    'status': 'SUCCESS',
                    'reconciled': True,
                    'payment': AdminPaymentDetailSerializer(payment).data,
                    'message': 'KHQR payment verified with Bakong and marked COMPLETED.',
                },
                status=status.HTTP_200_OK,
            )

        if action == 'MARK_COD_COLLECTED':
            if payment.payment_method != 'COD':
                return Response(
                    {
                        "error": {
                            "code": "INVALID_ACTION",
                            "message": "MARK_COD_COLLECTED only applies to Cash on Delivery payments.",
                        }
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                payment, newly_completed = complete_payment(
                    payment.id,
                    action='COD_COLLECTED',
                    raw_data={'actor': actor, 'notes': notes, 'reference': reference},
                    transaction_reference=reference or None,
                )
            except PaymentStateError as exc:
                return Response(
                    {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
            return Response(
                {
                    'status': 'SUCCESS',
                    'reconciled': newly_completed,
                    'payment': AdminPaymentDetailSerializer(payment).data,
                    'message': 'COD cash collection recorded and Order Service notified.',
                },
                status=status.HTTP_200_OK,
            )

        if action == 'MARK_REFUNDED':
            try:
                payment, newly_refunded = refund_payment(
                    payment.id,
                    notes=notes,
                    actor=actor,
                )
            except PaymentStateError as exc:
                return Response(
                    {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
            return Response(
                {
                    'status': 'REFUNDED',
                    'reconciled': newly_refunded,
                    'payment': AdminPaymentDetailSerializer(payment).data,
                    'message': 'Payment marked REFUNDED and Order Service notified.',
                },
                status=status.HTTP_200_OK,
            )

        if action == 'MARK_FAILED':
            try:
                payment, newly_failed = fail_payment(
                    payment.id,
                    action='ADMIN_MARKED_FAILED',
                    raw_data={'actor': actor, 'notes': notes},
                )
            except PaymentStateError as exc:
                return Response(
                    {"error": {"code": "INVALID_PAYMENT_STATE", "message": str(exc)}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment = Payment.objects.prefetch_related('transactions').get(id=payment.id)
            return Response(
                {
                    'status': 'FAILED',
                    'reconciled': newly_failed,
                    'payment': AdminPaymentDetailSerializer(payment).data,
                    'message': 'Payment marked FAILED.',
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {"error": {"code": "INVALID_ACTION", "message": "Unsupported reconcile action."}},
            status=status.HTTP_400_BAD_REQUEST,
        )
