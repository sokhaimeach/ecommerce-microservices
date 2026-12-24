/** Pure snake_case DTO -> strict camelCase domain mappers for API service boundaries. */

import type {
  AdminDashboardStats,
  AdminInventoryItem,
  AdminOrderDetail,
  AdminOrderStatusHistory,
  AdminOrderSummary,
  AdminPaymentStats,
  CartItem,
  Courier,
  DeliveryShipment,
  DeliveryStatus,
  DeliveryTimelineEvent,
  Payment,
  PaymentStatus,
  PaymentTransaction,
  ShippingMethodConfig,
  StockMovement,
  StockMovementType,
} from './index';

type RawRecord = Record<string, unknown>;

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : val == null ? fallback : String(val);
}

function num(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function optNum(val: unknown): number | undefined {
  if (val == null || val === '') return undefined;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function bool(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function mapDeliveryTimelineEventDto(raw: RawRecord): DeliveryTimelineEvent {
  return {
    id: num(raw['id']),
    status: str(raw['status']),
    title: str(raw['title']),
    description: str(raw['description']),
    location: str(raw['location']),
    occurredAt: str(raw['occurred_at'] ?? raw['occurredAt']),
  };
}

export function mapDeliveryShipmentDto(raw: RawRecord): DeliveryShipment {
  const rawTimeline = Array.isArray(raw['timeline']) ? (raw['timeline'] as RawRecord[]) : [];
  return {
    id: str(raw['id']),
    orderNumber: str(raw['order_number'] ?? raw['orderNumber']),
    trackingNumber: str(raw['tracking_number'] ?? raw['trackingNumber']),
    courierId: raw['courier_id'] != null ? num(raw['courier_id']) : null,
    courierName: str(raw['courier_name'] ?? raw['courierName']),
    courierPhone: str(raw['courier_phone'] ?? raw['courierPhone']),
    driverName: raw['driver_name'] != null ? str(raw['driver_name']) : (raw['driverName'] as string | undefined),
    driverPhone: raw['driver_phone'] != null ? str(raw['driver_phone']) : (raw['driverPhone'] as string | undefined),
    vehicleInfo: raw['vehicle_info'] != null ? str(raw['vehicle_info']) : (raw['vehicleInfo'] as string | undefined),
    status: str(raw['status'], 'PENDING_DISPATCH') as DeliveryStatus,
    shippingMethodCode: str(raw['shipping_method_code'] ?? raw['shippingMethodCode']),
    destinationCity: str(raw['destination_city'] ?? raw['destinationCity']),
    destinationAddress: str(raw['destination_address'] ?? raw['destinationAddress']),
    recipientName: str(raw['recipient_name'] ?? raw['recipientName']),
    recipientPhone: str(raw['recipient_phone'] ?? raw['recipientPhone']),
    originLat: num(raw['origin_lat'] ?? raw['originLat']),
    originLng: num(raw['origin_lng'] ?? raw['originLng']),
    destLat: num(raw['dest_lat'] ?? raw['destLat']),
    destLng: num(raw['dest_lng'] ?? raw['destLng']),
    currentLat: optNum(raw['current_lat'] ?? raw['currentLat']),
    currentLng: optNum(raw['current_lng'] ?? raw['currentLng']),
    heading: optNum(raw['heading']),
    speed: optNum(raw['speed']),
    estimatedDeliveryAt: (raw['estimated_delivery_at'] ?? raw['estimatedDeliveryAt']) as string | undefined,
    dispatchedAt: (raw['dispatched_at'] ?? raw['dispatchedAt']) as string | undefined,
    deliveredAt: (raw['delivered_at'] ?? raw['deliveredAt']) as string | undefined,
    timeline: rawTimeline.map(mapDeliveryTimelineEventDto),
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
    updatedAt: str(raw['updated_at'] ?? raw['updatedAt']),
  };
}

export function mapStockMovementDto(raw: RawRecord): StockMovement {
  return {
    id: num(raw['id']),
    variantId: num(raw['variant_id'] ?? raw['variantId']),
    sku: str(raw['sku']),
    productTitle: str(raw['product_title'] ?? raw['productTitle'], 'Product'),
    quantityChange: num(raw['quantity_change'] ?? raw['quantityChange']),
    movementType: str(raw['movement_type'] ?? raw['movementType'], 'ADJUSTMENT') as StockMovementType,
    referenceId: str(raw['reference_id'] ?? raw['referenceId']),
    balanceAfter: num(raw['balance_after'] ?? raw['balanceAfter']),
    notes: str(raw['notes']),
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
  };
}

export function mapAdminInventoryItemDto(raw: RawRecord): AdminInventoryItem {
  const stock = num(raw['stock']);
  return {
    id: num(raw['id']),
    productId: num(raw['product_id'] ?? raw['productId']),
    productTitle: str(raw['product_title'] ?? raw['productTitle'], 'Product'),
    categoryName: str(raw['category_name'] ?? raw['categoryName']),
    department: str(raw['department']),
    sku: str(raw['sku']),
    size: str(raw['size']),
    color: str(raw['color']),
    colorHex: str(raw['color_hex'] ?? raw['colorHex']),
    stock,
    effectivePrice: num(raw['effective_price'] ?? raw['effectivePrice']),
    thumbnail: str(raw['thumbnail']),
    isActive: bool(raw['is_active'] ?? raw['isActive'], true),
    lowStock: bool(raw['low_stock'] ?? raw['lowStock'], stock <= 5),
  };
}

export function mapAdminOrderSummaryDto(raw: RawRecord): AdminOrderSummary {
  return {
    id: str(raw['id']),
    orderNumber: str(raw['order_number'] ?? raw['orderNumber'] ?? raw['id']),
    customerName: str(raw['customer_name'] ?? raw['customerName'], 'Customer'),
    customerEmail: str(raw['customer_email'] ?? raw['customerEmail']),
    customerPhone: str(raw['customer_phone'] ?? raw['customerPhone']),
    cityProvince: str(raw['city_province'] ?? raw['cityProvince'], 'Phnom Penh'),
    totalUsd: num(raw['total_usd'] ?? raw['totalUsd']),
    totalKhr: num(raw['total_khr'] ?? raw['totalKhr']),
    status: str(raw['status'], 'PENDING'),
    paymentMethod: raw['payment_method'] != null ? str(raw['payment_method']) : (raw['paymentMethod'] as string | undefined),
    paymentStatus: str(raw['payment_status'] ?? raw['paymentStatus'], 'UNPAID'),
    shippingMethodName: str(raw['shipping_method_name'] ?? raw['shippingMethodName']),
    itemsCount: num(raw['items_count'] ?? raw['itemsCount']),
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
  };
}

export function mapAdminOrderStatusHistoryDto(raw: RawRecord): AdminOrderStatusHistory {
  const changedBy = raw['changed_by_user_id'] ?? raw['changedByUserId'];
  return {
    id: num(raw['id']),
    fromStatus: str(raw['from_status'] ?? raw['fromStatus']),
    toStatus: str(raw['to_status'] ?? raw['toStatus']),
    changedByUserId: changedBy != null ? num(changedBy) : null,
    notes: str(raw['notes']),
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
  };
}

export function mapAdminOrderDetailDto(raw: RawRecord): AdminOrderDetail {
  const rawItems = Array.isArray(raw['items']) ? (raw['items'] as RawRecord[]) : [];
  const items: CartItem[] = rawItems.map((item) => ({
    id: item['id'] != null ? str(item['id']) : undefined,
    productId: num(item['product_id'] ?? item['productId'] ?? item['variant_id'] ?? item['variantId']),
    variantId: optNum(item['variant_id'] ?? item['variantId']),
    sku: str(item['sku']),
    selectedSize: str(item['size'] ?? item['selectedSize']),
    selectedColor: str(item['color'] ?? item['selectedColor']),
    title: str(item['product_title'] ?? item['title'], 'Item'),
    price: num(item['unit_price'] ?? item['price']),
    thumbnail: str(item['thumbnail']),
    quantity: num(item['quantity'], 1),
  }));

  const rawHistory = Array.isArray(raw['status_history'] ?? raw['statusHistory'])
    ? ((raw['status_history'] ?? raw['statusHistory']) as RawRecord[])
    : [];
  const rawShipment = raw['shipment'] && typeof raw['shipment'] === 'object' ? (raw['shipment'] as RawRecord) : null;

  const customerName = str(raw['customer_name'] ?? raw['customerName'], 'Customer');
  const customerEmail = str(raw['customer_email'] ?? raw['customerEmail']);
  const customerPhone = str(raw['customer_phone'] ?? raw['customerPhone']);
  const cityProvince = str(raw['city_province'] ?? raw['cityProvince'], 'Phnom Penh');
  const streetAddress = str(raw['street_address'] ?? raw['shipping_address'] ?? raw['shippingAddress']);
  const subtotalUsd = num(raw['subtotal'] ?? raw['subtotal_usd'] ?? raw['subtotalUsd']);
  const shippingFeeUsd = num(raw['shipping_cost'] ?? raw['shipping_fee_usd'] ?? raw['shippingFeeUsd'] ?? raw['shippingCost']);
  const tax = num(raw['tax']);
  const totalUsd = num(raw['total_usd'] ?? raw['totalUsd'] ?? raw['total']);
  const totalKhr = num(raw['total_khr'] ?? raw['totalKhr']);

  return {
    id: str(raw['id']),
    orderNumber: str(raw['order_number'] ?? raw['orderNumber'] ?? raw['id']),
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
    updatedAt: str(raw['updated_at'] ?? raw['updatedAt']),
    customer: {
      name: customerName,
      email: customerEmail,
      phone: customerPhone,
      telegram: str(raw['customer_telegram'] ?? raw['customerTelegram']),
      address: streetAddress,
      cityProvince,
      khanDistrict: str(raw['khan_district'] ?? raw['khanDistrict']),
      sangkatCommune: str(raw['sangkat_commune'] ?? raw['sangkatCommune']),
      streetAddress,
      landmark: str(raw['landmark']),
    },
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress: streetAddress,
    cityProvince,
    items,
    subtotal: subtotalUsd,
    subtotalUsd,
    shippingCost: shippingFeeUsd,
    shippingFeeUsd,
    tax,
    total: totalUsd,
    totalUsd,
    totalKhr,
    trackingNumber: rawShipment ? str(rawShipment['tracking_number'] ?? rawShipment['trackingNumber']) : (raw['tracking_number'] as string | undefined),
    status: str(raw['status'], 'PENDING') as AdminOrderDetail['status'],
    paymentMethod: raw['payment_method'] != null ? str(raw['payment_method']) : (raw['paymentMethod'] as string | undefined),
    paymentStatus: str(raw['payment_status'] ?? raw['paymentStatus'], 'UNPAID'),
    allowedNextStatuses: Array.isArray(raw['allowed_next_statuses'])
      ? (raw['allowed_next_statuses'] as AdminOrderDetail['allowedNextStatuses'])
      : undefined,
    statusHistory: rawHistory.map(mapAdminOrderStatusHistoryDto),
    shipment: rawShipment ? mapDeliveryShipmentDto(rawShipment) : undefined,
  };
}

export function mapAdminDashboardStatsDto(raw: RawRecord): AdminDashboardStats {
  const rawRecent = Array.isArray(raw['recent_orders'] ?? raw['recentOrders'])
    ? ((raw['recent_orders'] ?? raw['recentOrders']) as RawRecord[])
    : [];
  return {
    totalRevenue: num(raw['total_revenue'] ?? raw['totalRevenue']),
    totalOrders: num(raw['total_orders'] ?? raw['totalOrders']),
    pendingFulfillmentCount: num(raw['pending_fulfillment_count'] ?? raw['pendingFulfillmentCount']),
    dispatchedCount: num(raw['dispatched_count'] ?? raw['dispatchedCount']),
    recentOrders: rawRecent.map(mapAdminOrderSummaryDto),
  };
}

export function mapPaymentTransactionDto(raw: RawRecord): PaymentTransaction {
  return {
    id: num(raw['id']),
    action: str(raw['action']),
    rawData: (raw['raw_data'] ?? raw['rawData'] ?? {}) as Record<string, unknown>,
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
  };
}

export function mapPaymentDto(raw: RawRecord): Payment {
  const rawTxs = Array.isArray(raw['transactions']) ? (raw['transactions'] as RawRecord[]) : undefined;
  return {
    id: str(raw['id']),
    orderId: str(raw['order_id'] ?? raw['orderId']),
    orderNumber: str(raw['order_number'] ?? raw['orderNumber']),
    paymentMethod: str(raw['payment_method'] ?? raw['paymentMethod'], 'KHQR'),
    amountUsd: num(raw['amount_usd'] ?? raw['amountUsd']),
    amountKhr: num(raw['amount_khr'] ?? raw['amountKhr']),
    status: str(raw['status'], 'PENDING') as PaymentStatus,
    transactionReference: (raw['transaction_reference'] ?? raw['transactionReference'] ?? null) as string | null,
    khqrPayload: (raw['khqr_payload'] ?? raw['khqrPayload']) as string | undefined,
    khqrMd5: (raw['khqr_md5'] ?? raw['khqrMd5']) as string | undefined,
    expiresAt: (raw['expires_at'] ?? raw['expiresAt'] ?? null) as string | null,
    paidAt: (raw['paid_at'] ?? raw['paidAt'] ?? null) as string | null,
    createdAt: str(raw['created_at'] ?? raw['createdAt']),
    updatedAt: (raw['updated_at'] ?? raw['updatedAt']) as string | undefined,
    transactionCount: optNum(raw['transaction_count'] ?? raw['transactionCount']),
    transactions: rawTxs?.map(mapPaymentTransactionDto),
  };
}

export function mapAdminPaymentStatsDto(raw: RawRecord): AdminPaymentStats {
  return {
    totalPayments: num(raw['total_payments'] ?? raw['totalPayments']),
    totalRevenueUsd: num(raw['total_revenue_usd'] ?? raw['totalRevenueUsd']),
    totalRevenueKhr: num(raw['total_revenue_khr'] ?? raw['totalRevenueKhr']),
    settledCount: num(raw['settled_count'] ?? raw['settledCount']),
    totalSettledKhqrUsd: num(raw['total_settled_khqr_usd'] ?? raw['totalSettledKhqrUsd']),
    totalSettledKhqrKhr: num(raw['total_settled_khqr_khr'] ?? raw['totalSettledKhqrKhr']),
    settledKhqrCount: num(raw['settled_khqr_count'] ?? raw['settledKhqrCount']),
    pendingCodUsd: num(raw['pending_cod_usd'] ?? raw['pendingCodUsd']),
    pendingCodKhr: num(raw['pending_cod_khr'] ?? raw['pendingCodKhr']),
    pendingCodCount: num(raw['pending_cod_count'] ?? raw['pendingCodCount']),
    settledCodUsd: num(raw['settled_cod_usd'] ?? raw['settledCodUsd']),
    settledCodKhr: num(raw['settled_cod_khr'] ?? raw['settledCodKhr']),
    settledCodCount: num(raw['settled_cod_count'] ?? raw['settledCodCount']),
    pendingKhqrCount: num(raw['pending_khqr_count'] ?? raw['pendingKhqrCount']),
    expiredKhqrCount: num(raw['expired_khqr_count'] ?? raw['expiredKhqrCount']),
    failedCount: num(raw['failed_count'] ?? raw['failedCount']),
    refundedUsd: num(raw['refunded_usd'] ?? raw['refundedUsd']),
    refundedKhr: num(raw['refunded_khr'] ?? raw['refundedKhr']),
    refundedCount: num(raw['refunded_count'] ?? raw['refundedCount']),
  };
}

export function mapCourierDto(raw: RawRecord): Courier {
  return {
    id: num(raw['id']),
    userId: raw['user_id'] != null ? num(raw['user_id']) : null,
    name: str(raw['name']),
    phone: str(raw['phone']),
    vehicleType: str(raw['vehicle_type'] ?? raw['vehicleType'], 'MOTO'),
    vehiclePlate: str(raw['vehicle_plate'] ?? raw['vehiclePlate']),
    isActive: bool(raw['is_active'] ?? raw['isActive'], true),
    lastLat: raw['last_lat'] != null ? num(raw['last_lat']) : null,
    lastLng: raw['last_lng'] != null ? num(raw['last_lng']) : null,
  };
}

export function mapShippingMethodDto(raw: RawRecord): ShippingMethodConfig {
  return {
    id: num(raw['id']),
    code: str(raw['code']),
    name: str(raw['name']),
    description: str(raw['description']),
    rateUsd: num(raw['rate_usd'] ?? raw['rateUsd']),
    estimatedDeliveryDays: str(raw['estimated_delivery_days'] ?? raw['estimatedDeliveryDays']),
    isActive: bool(raw['is_active'] ?? raw['isActive'], true),
  };
}
