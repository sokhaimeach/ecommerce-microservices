export * from './jwt';
export * from './mappers';

export type Audience = 'all' | 'men' | 'women' | 'kids' | 'unisex';
export type Department = 'all' | 'clothes' | 'shoes' | 'accessories';
export type Subcategory =
  | 'all'
  // Clothes
  | 'tshirt'
  | 'sweater'
  | 'hoodies'
  // Shoes
  | 'running'
  | 'basketball'
  | 'lifestyle'
  // Accessories
  | 'hat'
  | 'jewelry'
  | 'socks';

export type UserRole = 'customer' | 'rider' | 'staff';

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentId?: number | null;
  department: Department;
  audience: Audience;
  isActive: boolean;
  sortOrder: number;
  productCount?: number;
}

export type ProductVariant = {
  id: number;
  productId: number;
  sku: string;
  size?: string;
  color?: string;
  colorHex?: string;
  price?: number;
  stock: number;
  isDefault?: boolean;
  isActive?: boolean;
  thumbnail?: string;
};

export type Product = {
  id: number;
  slug?: string;
  title: string;
  description: string;
  price: number;
  stock: number;
  thumbnail: string;
  category: string;
  audience?: Audience;
  department?: Department;
  subcategory?: Subcategory;
  fabric?: string;
  sizes?: string[];
  colors?: { name: string; hex?: string; thumbnail?: string }[];
  variants?: ProductVariant[];
  imageWidth?: number;
  imageHeight?: number;
};

export type CartItem = {
  id?: string;
  productId: number;
  variantId?: number;
  sku?: string;
  selectedSize?: string;
  selectedColor?: string;
  title: string;
  price: number;
  thumbnail: string;
  quantity: number;
  maxStock?: number;
  selected?: boolean;
};

export type WishlistItem = {
  productId: number;
  variantId?: number;
  sku?: string;
  selectedSize?: string;
  selectedColor?: string;
  title: string;
  price: number;
  thumbnail: string;
  category: string;
  audience?: Audience;
  department?: Department;
  subcategory?: Subcategory;
  fabric?: string;
  sizes?: string[];
  stock: number;
  addedAt: string;
};

export type ShippingMethod =
  | 'phnom_penh_express'
  | 'phnom_penh_standard'
  | 'provincial';

export interface ShippingMethodConfig {
  id: number;
  code: ShippingMethod | string;
  name: string;
  description?: string;
  rateUsd: number;
  estimatedDeliveryDays: string;
  isActive: boolean;
}

export type PaymentMethod = 'khqr' | 'cod' | 'card';

export type Customer = {
  name: string;
  email: string;
  phone: string;
  telegram?: string;
  address: string;
  cityProvince: string;
  khanDistrict?: string;
  sangkatCommune?: string;
  streetAddress: string;
  landmark?: string;
  street?: string;
  apartment?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  shippingMethod?: ShippingMethod;
  shippingCost?: number;
  paymentMethod?: PaymentMethod;
  cardNumberLast4?: string;
  orderNotes?: string;
};

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type OrderPaymentStatus = 'UNPAID' | 'PAID' | 'REFUNDED';

export type Order = {
  id: string;
  createdAt: string;
  customer: Customer;
  items: CartItem[];
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  totalKhr?: number;
  trackingNumber?: string;
  status?: 'confirmed' | 'processing' | 'out_for_delivery' | 'delivered' | 'pending' | OrderStatus;
  paymentStatus?: OrderPaymentStatus | 'PENDING' | 'FAILED' | string;
};

export type UserAddress = {
  id?: number;
  fullName?: string;
  phone?: string;
  telegram?: string;
  cityProvince: string;
  khanDistrict?: string;
  sangkatCommune?: string;
  streetAddress: string;
  landmark?: string;
  isDefault?: boolean;
  street?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
  isStaff?: boolean;
  isSuperuser?: boolean;
  phone?: string;
  telegram?: string;
  address?: UserAddress;
};

export interface AdminCustomerSummary {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  telegram: string;
  role: UserRole;
  isActive: boolean;
  dateJoined: string;
  addresses?: UserAddress[];
}

export interface StaffUserSummary {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: UserRole;
  isStaff: boolean;
  isSuperuser: boolean;
  isActive: boolean;
  dateJoined: string;
}

export type DeliveryStatus =
  | 'PENDING_DISPATCH'
  | 'PACKED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED_ATTEMPT'
  | 'RETURNED';

export type DeliveryTimelineEvent = {
  id: number;
  status: string;
  title: string;
  description: string;
  location: string;
  occurredAt: string;
};

export interface Courier {
  id: number;
  userId?: number | null;
  name: string;
  phone: string;
  vehicleType: 'MOTO' | 'TUKTUK' | 'VAN' | string;
  vehiclePlate: string;
  isActive: boolean;
  lastLat?: number | null;
  lastLng?: number | null;
}

export type DeliveryShipment = {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  courierId?: number | null;
  courierName: string;
  courierPhone: string;
  driverName?: string;
  driverPhone?: string;
  vehicleInfo?: string;
  status: DeliveryStatus;
  shippingMethodCode: string;
  destinationCity: string;
  destinationAddress: string;
  recipientName: string;
  recipientPhone: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  currentLat?: number;
  currentLng?: number;
  heading?: number;
  speed?: number;
  estimatedDeliveryAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  timeline: DeliveryTimelineEvent[];
  createdAt: string;
  updatedAt: string;
};

export type StockMovementType =
  | 'PURCHASE'
  | 'RESTOCK'
  | 'RETURN'
  | 'ADJUSTMENT'
  | 'RESERVATION'
  | 'RELEASE';

export type StockMovement = {
  id: number;
  variantId: number;
  sku: string;
  productTitle: string;
  quantityChange: number;
  movementType: StockMovementType;
  referenceId: string;
  balanceAfter: number;
  notes: string;
  createdAt: string;
};

export type AdminInventoryItem = {
  id: number;
  productId: number;
  productTitle: string;
  categoryName: string;
  department: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  effectivePrice: number;
  thumbnail: string;
  isActive: boolean;
  lowStock: boolean;
};

export interface InventoryValuation {
  totalSkus: number;
  activeSkus: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalValuationUsd: number;
  byDepartment: Array<{
    department: string;
    skuCount: number;
    units: number;
    valuationUsd: number;
  }>;
}

export type AdminOrderSummary = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  cityProvince: string;
  totalUsd: number;
  totalKhr: number;
  status: string;
  paymentMethod?: string;
  paymentStatus: string;
  shippingMethodName: string;
  itemsCount: number;
  createdAt: string;
};

export type AdminOrderStatusHistory = {
  id: number;
  fromStatus: string;
  toStatus: string;
  changedByUserId: number | null;
  notes: string;
  createdAt: string;
};

export type AdminOrderDetail = Order & {
  orderNumber: string;
  paymentMethod?: string;
  subtotalUsd: number;
  shippingFeeUsd: number;
  totalUsd: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  cityProvince: string;
  allowedNextStatuses?: OrderStatus[];
  statusHistory: AdminOrderStatusHistory[];
  shipment?: DeliveryShipment;
  updatedAt: string;
};

export type AdminDashboardStats = {
  totalRevenue: number;
  totalOrders: number;
  pendingFulfillmentCount: number;
  dispatchedCount: number;
  recentOrders: AdminOrderSummary[];
};

export interface SalesTrajectoryPoint {
  date: string;
  ordersCount: number;
  revenueUsd: number;
  paidOrdersCount: number;
}

export interface AnalyticsBreakdown {
  summary: {
    totalOrders: number;
    paidOrders: number;
    cancelledOrders: number;
    totalRevenueUsd: number;
    averageOrderValueUsd: number;
  };
  byPaymentMethod: Array<{ paymentMethod: string; ordersCount: number; revenueUsd: number }>;
  byProvince: Array<{ cityProvince: string; ordersCount: number; revenueUsd: number }>;
  topSkus: Array<{ sku: string; productTitle: string; unitsSold: number; revenueUsd: number }>;
}

export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

export interface PaymentTransaction {
  id: number;
  action: string;
  rawData: Record<string, unknown>;
  createdAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentMethod: 'KHQR' | 'COD' | string;
  amountUsd: number;
  amountKhr: number;
  status: PaymentStatus;
  transactionReference: string | null;
  khqrPayload?: string;
  khqrMd5?: string;
  expiresAt?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  transactionCount?: number;
  transactions?: PaymentTransaction[];
}

export interface AdminPaymentStats {
  totalPayments: number;
  totalRevenueUsd: number;
  totalRevenueKhr: number;
  settledCount: number;
  totalSettledKhqrUsd: number;
  totalSettledKhqrKhr: number;
  settledKhqrCount: number;
  pendingCodUsd: number;
  pendingCodKhr: number;
  pendingCodCount: number;
  settledCodUsd: number;
  settledCodKhr: number;
  settledCodCount: number;
  pendingKhqrCount: number;
  expiredKhqrCount: number;
  failedCount: number;
  refundedUsd: number;
  refundedKhr: number;
  refundedCount: number;
}

export type PaymentReconcileAction =
  | 'REVERIFY_KHQR'
  | 'MARK_COD_COLLECTED'
  | 'MARK_REFUNDED'
  | 'MARK_FAILED';

export interface NotificationItem {
  id: string;
  userId: number | null;
  orderId: string | null;
  idempotencyKey?: string | null;
  channel: 'EMAIL' | 'TELEGRAM';
  recipient: string;
  subject: string;
  message: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  errorMessage?: string;
  retryCount: number;
  sentAt: string | null;
  createdAt: string;
}

export type ProductUpsertInput = {
  title: string;
  slug?: string;
  description: string;
  categoryId: number;
  department: Department;
  audience: Audience;
  subcategory?: string;
  fabric?: string;
  basePrice: number;
  isActive?: boolean;
  isFeatured?: boolean;
  variants?: {
    id?: number;
    sku: string;
    size?: string;
    color?: string;
    colorHex?: string;
    stock: number;
    priceOverride?: number;
    isDefault?: boolean;
    isActive?: boolean;
  }[];
  images?: {
    id?: number;
    imageUrl: string;
    altText?: string;
    isPrimary?: boolean;
    sortOrder?: number;
  }[];
};
