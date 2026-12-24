from rest_framework import serializers
from apps.payments.models import Payment, PaymentTransaction


class CreatePaymentSerializer(serializers.Serializer):
    """
    Client request payload for creating a payment intent.
    Note: amount_usd, amount_khr, and order_number are optional for backward compatibility
    with legacy callers and are ALWAYS ignored in favor of authoritative order-service totals.
    """

    order_id = serializers.UUIDField()
    order_number = serializers.CharField(required=False, allow_blank=True, default='')
    payment_method = serializers.ChoiceField(
        choices=(('KHQR', 'Bakong KHQR'), ('COD', 'Cash on Delivery')),
        default='KHQR',
    )
    amount_usd = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    amount_khr = serializers.IntegerField(required=False, default=0)


class PaymentTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransaction
        fields = ['id', 'action', 'raw_data', 'created_at']


class PaymentDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            'id',
            'order_id',
            'order_number',
            'payment_method',
            'amount_usd',
            'amount_khr',
            'status',
            'transaction_reference',
            'khqr_payload',
            'khqr_md5',
            'expires_at',
            'paid_at',
            'created_at',
            'updated_at',
        ]


class AdminPaymentListSerializer(serializers.ModelSerializer):
    transaction_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id',
            'order_id',
            'order_number',
            'payment_method',
            'amount_usd',
            'amount_khr',
            'status',
            'transaction_reference',
            'khqr_md5',
            'expires_at',
            'paid_at',
            'created_at',
            'updated_at',
            'transaction_count',
        ]


class AdminPaymentDetailSerializer(serializers.ModelSerializer):
    transactions = PaymentTransactionSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id',
            'order_id',
            'order_number',
            'payment_method',
            'amount_usd',
            'amount_khr',
            'status',
            'transaction_reference',
            'khqr_payload',
            'khqr_md5',
            'expires_at',
            'paid_at',
            'created_at',
            'updated_at',
            'transactions',
        ]


class AdminPaymentReconcileSerializer(serializers.Serializer):
    ACTION_CHOICES = (
        ('REVERIFY_KHQR', 'Re-verify KHQR with NBC Bakong'),
        ('MARK_COD_COLLECTED', 'Mark COD Cash Collected'),
        ('MARK_REFUNDED', 'Mark Payment Refunded'),
        ('MARK_FAILED', 'Mark Payment Failed'),
    )

    action = serializers.ChoiceField(choices=ACTION_CHOICES)
    notes = serializers.CharField(required=False, allow_blank=True, default='', max_length=500)
    reference = serializers.CharField(required=False, allow_blank=True, default='', max_length=120)
