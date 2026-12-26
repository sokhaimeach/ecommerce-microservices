import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AdminDashboardStats,
  AdminInventoryItem,
  AdminOrderDetail,
  AdminOrderSummary,
  DeliveryShipment,
  SalesTrajectoryPoint,
  StockMovement,
  UserAddress,
  UserRole,
  mapAdminDashboardStatsDto,
  mapAdminInventoryItemDto,
  mapAdminOrderDetailDto,
  mapAdminOrderSummaryDto,
  mapDeliveryShipmentDto,
  mapStockMovementDto,
} from '@ec/types';
import { environment } from '../../../environments/environment';
import {
  ADMIN_CATEGORY_FIXTURES,
  adjustFixtureStock,
  fixtureDashboardStats,
  fixtureInventory,
  fixtureMovements,
  fixtureOrderDetail,
  fixtureOrders,
  fixtureProductDetail,
  fixtureProducts,
  patchFixtureProduct,
  saveFixtureProduct,
  updateFixtureOrder,
} from '../data/admin-fixtures';
import { SKIP_ADMIN_AUTH } from '../interceptors/admin-auth.interceptor';

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  parent?: number | null;
  department?: string;
  audience?: string;
  description?: string;
  is_active?: boolean;
  sort_order?: number;
  product_count?: number;
  children_count?: number;
}

export interface AdminCategoryPayload {
  name: string;
  slug?: string;
  parent?: number | null;
  department?: string;
  audience?: string;
  description?: string;
  is_active?: boolean;
  sort_order?: number;
}

export interface AdminProductImage {
  id?: number;
  image_url: string;
  alt_text?: string;
  is_primary: boolean;
  sort_order: number;
}

export interface AdminProductVariant {
  id?: number;
  sku: string;
  size?: string;
  color?: string;
  color_hex?: string;
  stock: number;
  price_override?: number | string | null;
  is_default?: boolean;
  is_active?: boolean;
}

export interface AdminProduct {
  id: number;
  title: string;
  slug: string;
  description?: string;
  base_price: number | string;
  category?: AdminCategory | null;
  category_id?: number;
  department: string;
  audience: string;
  subcategory: string;
  fabric?: string;
  is_active: boolean;
  is_featured?: boolean;
  thumbnail?: string;
  total_stock?: number;
  variants?: AdminProductVariant[];
  images?: AdminProductImage[];
  created_at?: string;
}

export interface PaginatedResponse<T> {
  results: T[];
  count: number;
}

export type AnalyticsRange = '7d' | '30d' | '90d';

export interface AdminTrajectoryResponse {
  range: AnalyticsRange;
  startDate: string;
  endDate: string;
  totalRevenueUsd: number;
  totalOrders: number;
  paidOrders: number;
  series: SalesTrajectoryPoint[];
}

export interface AdminPaymentStatsResponse {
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

export type AdminPaymentReconcileAction =
  | 'REVERIFY_KHQR'
  | 'MARK_COD_COLLECTED'
  | 'MARK_REFUNDED'
  | 'MARK_FAILED';

export interface AdminPaymentTransaction {
  id: number;
  action: string;
  rawData: Record<string, unknown>;
  createdAt: string;
}

export interface AdminPaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentMethod: 'KHQR' | 'COD' | string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED' | string;
  amountUsd: number;
  amountKhr: number;
  transactionReference: string;
  khqrMd5: string;
  transactionCount: number;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  transactions?: AdminPaymentTransaction[];
}

export interface AdminPaymentReconcileResult {
  status: string;
  reconciled: boolean;
  message: string;
  payment: AdminPaymentRecord;
}

export interface StockAdjustmentPayload {
  variant_id: number;
  quantity_change: number;
  movement_type: 'RESTOCK' | 'ADJUSTMENT' | 'RETURN' | 'PURCHASE' | 'RESERVATION';
  notes?: string;
}

export type AdminCourierStatus = 'AVAILABLE' | 'ON_DELIVERY' | 'OFF_DUTY';

export interface AdminCourierRecord {
  id: number;
  userId: number | null;
  name: string;
  phone: string;
  vehicleType: string;
  plateNumber: string;
  zone: string;
  status: AdminCourierStatus | string;
  isActive: boolean;
  currentLat: number | null;
  currentLng: number | null;
  activeShipmentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCourierPayload {
  name: string;
  phone: string;
  vehicle_type: string;
  plate_number?: string;
  zone?: string;
  status?: AdminCourierStatus;
  user_id?: number | null;
  is_active?: boolean;
  current_lat?: number | null;
  current_lng?: number | null;
}

export type AssignShipmentStage = 'PACKED' | 'PICKED_UP' | 'OUT_FOR_DELIVERY';

export interface AdminCustomerRecord {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  telegram: string;
  role: UserRole;
  isActive: boolean;
  dateJoined: string;
  addresses: UserAddress[];
}

export interface AdminSalesBreakdownResponse {
  range: string;
  startDate: string | null;
  endDate: string;
  summary: {
    totalOrders: number;
    paidOrders: number;
    cancelledOrders: number;
    totalRevenueUsd: number;
    averageOrderValueUsd: number;
  };
  byPaymentMethod: Array<{
    paymentMethod: string;
    ordersCount: number;
    paidOrdersCount: number;
    revenueUsd: number;
  }>;
  byProvince: Array<{
    cityProvince: string;
    ordersCount: number;
    revenueUsd: number;
  }>;
  topSkus: Array<{
    sku: string;
    productTitle: string;
    unitsSold: number;
    revenueUsd: number;
  }>;
}

export interface AdminInventoryValuationResponse {
  totalSkus: number;
  inStockSkus: number;
  lowStockSkus: number;
  outOfStockSkus: number;
  totalUnits: number;
  totalRetailValueUsd: number;
  totalRetailValueKhr: number;
  lowStockThreshold: number;
  byDepartment: Array<{
    department: string;
    skuCount: number;
    totalUnits: number;
    retailValueUsd: number;
  }>;
}

export interface AdminShippingMethodRecord {
  id: number;
  code: string;
  name: string;
  rateUsd: number;
  estimatedDeliveryDays: string;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminShippingMethodPayload {
  name: string;
  rate_usd: string | number;
  estimated_delivery_days: string;
  is_active: boolean;
}

export interface AdminStaffUserRecord {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  telegram: string;
  role: UserRole;
  isStaff: boolean;
  isSuperuser: boolean;
  isActive: boolean;
  dateJoined: string;
}

export interface AdminStaffCreatePayload {
  email: string;
  username?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  telegram?: string;
  password: string;
  role: 'staff' | 'rider';
  is_superuser?: boolean;
  is_active?: boolean;
}

export interface ServiceReadinessProbe {
  key: string;
  name: string;
  endpoint: string;
  healthy: boolean;
  latencyMs: number;
  detail: string;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  readonly usingDevelopmentData = signal(false);

  private async withDevelopmentFallback<T>(
    request: () => Promise<T>,
    fixture: () => T | Promise<T>,
  ): Promise<T> {
    try {
      return await request();
    } catch (error) {
      if (environment.production || !environment.enableOfflineFixtures) throw error;
      this.usingDevelopmentData.set(true);
      return fixture();
    }
  }

  async checkGatewayHealth(): Promise<boolean> {
    try {
      await firstValueFrom(
        this.http.get(`${this.base}/health/`, {
          context: new HttpContext().set(SKIP_ADMIN_AUTH, true),
        }),
      );
      return true;
    } catch {
      try {
        await firstValueFrom(
          this.http.get(`${this.base}/catalog/categories/`, {
            context: new HttpContext().set(SKIP_ADMIN_AUTH, true),
          }),
        );
        return true;
      } catch {
        return false;
      }
    }
  }

  async fetchAdminDashboardStats(): Promise<AdminDashboardStats> {
    return this.withDevelopmentFallback(
      async () =>
        mapAdminDashboardStatsDto(
          await firstValueFrom(this.http.get<Record<string, unknown>>(`${this.base}/orders/admin/stats/`)),
        ),
      fixtureDashboardStats,
    );
  }

  async fetchSalesTrajectory(range: AnalyticsRange = '30d'): Promise<AdminTrajectoryResponse> {
    const params = new HttpParams().set('range', range);
    return this.withDevelopmentFallback(
      async () => {
        const raw = await firstValueFrom(
          this.http.get<Record<string, unknown>>(`${this.base}/orders/admin/analytics/trajectory/`, {
            params,
          }),
        );
        const rawSeries = Array.isArray(raw['series']) ? raw['series'] : [];
        const series: SalesTrajectoryPoint[] = rawSeries.map((item) => {
          const rec = item as Record<string, unknown>;
          return {
            date: String(rec['date'] ?? ''),
            revenueUsd: Number(rec['revenue_usd'] ?? rec['revenueUsd'] ?? 0) || 0,
            ordersCount: Number(rec['orders_count'] ?? rec['ordersCount'] ?? 0) || 0,
            paidOrdersCount: Number(rec['paid_orders_count'] ?? rec['paidOrdersCount'] ?? 0) || 0,
          };
        });
        return {
          range: (String(raw['range'] ?? range) as AnalyticsRange) || range,
          startDate: String(raw['start_date'] ?? raw['startDate'] ?? ''),
          endDate: String(raw['end_date'] ?? raw['endDate'] ?? ''),
          totalRevenueUsd: Number(raw['total_revenue_usd'] ?? raw['totalRevenueUsd'] ?? 0) || 0,
          totalOrders: Number(raw['total_orders'] ?? raw['totalOrders'] ?? 0) || 0,
          paidOrders: Number(raw['paid_orders'] ?? raw['paidOrders'] ?? 0) || 0,
          series,
        };
      },
      () => ({
        range,
        startDate: '',
        endDate: '',
        totalRevenueUsd: 0,
        totalOrders: 0,
        paidOrders: 0,
        series: [],
      }),
    );
  }

  async fetchAdminPaymentStats(): Promise<AdminPaymentStatsResponse> {
    return this.withDevelopmentFallback(
      async () => {
        const raw = await firstValueFrom(
          this.http.get<Record<string, unknown>>(`${this.base}/payments/admin/stats/`),
        );
        return {
          totalPayments: Number(raw['total_payments'] ?? 0) || 0,
          totalRevenueUsd: Number(raw['total_revenue_usd'] ?? 0) || 0,
          totalRevenueKhr: Number(raw['total_revenue_khr'] ?? 0) || 0,
          settledCount: Number(raw['settled_count'] ?? 0) || 0,
          totalSettledKhqrUsd: Number(raw['total_settled_khqr_usd'] ?? 0) || 0,
          totalSettledKhqrKhr: Number(raw['total_settled_khqr_khr'] ?? 0) || 0,
          settledKhqrCount: Number(raw['settled_khqr_count'] ?? 0) || 0,
          pendingCodUsd: Number(raw['pending_cod_usd'] ?? 0) || 0,
          pendingCodKhr: Number(raw['pending_cod_khr'] ?? 0) || 0,
          pendingCodCount: Number(raw['pending_cod_count'] ?? 0) || 0,
          settledCodUsd: Number(raw['settled_cod_usd'] ?? 0) || 0,
          settledCodKhr: Number(raw['settled_cod_khr'] ?? 0) || 0,
          settledCodCount: Number(raw['settled_cod_count'] ?? 0) || 0,
          pendingKhqrCount: Number(raw['pending_khqr_count'] ?? 0) || 0,
          expiredKhqrCount: Number(raw['expired_khqr_count'] ?? 0) || 0,
          failedCount: Number(raw['failed_count'] ?? 0) || 0,
          refundedUsd: Number(raw['refunded_usd'] ?? 0) || 0,
          refundedKhr: Number(raw['refunded_khr'] ?? 0) || 0,
          refundedCount: Number(raw['refunded_count'] ?? 0) || 0,
        };
      },
      () => ({
        totalPayments: 0,
        totalRevenueUsd: 0,
        totalRevenueKhr: 0,
        settledCount: 0,
        totalSettledKhqrUsd: 0,
        totalSettledKhqrKhr: 0,
        settledKhqrCount: 0,
        pendingCodUsd: 0,
        pendingCodKhr: 0,
        pendingCodCount: 0,
        settledCodUsd: 0,
        settledCodKhr: 0,
        settledCodCount: 0,
        pendingKhqrCount: 0,
        expiredKhqrCount: 0,
        failedCount: 0,
        refundedUsd: 0,
        refundedKhr: 0,
        refundedCount: 0,
      }),
    );
  }

  private mapAdminPaymentDto(raw: Record<string, unknown>): AdminPaymentRecord {
    const rawTx = Array.isArray(raw['transactions']) ? raw['transactions'] : undefined;
    return {
      id: String(raw['id'] ?? ''),
      orderId: String(raw['order_id'] ?? raw['orderId'] ?? ''),
      orderNumber: String(raw['order_number'] ?? raw['orderNumber'] ?? ''),
      paymentMethod: String(raw['payment_method'] ?? raw['paymentMethod'] ?? 'KHQR'),
      status: String(raw['status'] ?? 'PENDING'),
      amountUsd: Number(raw['amount_usd'] ?? raw['amountUsd'] ?? 0) || 0,
      amountKhr: Number(raw['amount_khr'] ?? raw['amountKhr'] ?? 0) || 0,
      transactionReference: String(raw['transaction_reference'] ?? raw['transactionReference'] ?? ''),
      khqrMd5: String(raw['khqr_md5'] ?? raw['khqrMd5'] ?? ''),
      transactionCount: Number(raw['transaction_count'] ?? raw['transactionCount'] ?? 0) || 0,
      paidAt: (raw['paid_at'] ?? raw['paidAt'] ?? null) as string | null,
      expiresAt: (raw['expires_at'] ?? raw['expiresAt'] ?? null) as string | null,
      createdAt: String(raw['created_at'] ?? raw['createdAt'] ?? ''),
      transactions: rawTx
        ? rawTx.map((tx) => {
            const r = tx as Record<string, unknown>;
            return {
              id: Number(r['id'] ?? 0),
              action: String(r['action'] ?? ''),
              rawData: (r['raw_data'] ?? r['rawData'] ?? {}) as Record<string, unknown>,
              createdAt: String(r['created_at'] ?? r['createdAt'] ?? ''),
            };
          })
        : undefined,
    };
  }

  async fetchAdminPayments(params?: {
    status?: string;
    payment_method?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminPaymentRecord>> {
    let httpParams = new HttpParams();
    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.payment_method && params.payment_method !== 'ALL') {
      httpParams = httpParams.set('payment_method', params.payment_method);
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const raw = await firstValueFrom(
      this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
        `${this.base}/payments/admin/`,
        { params: httpParams },
      ),
    );
    if (Array.isArray(raw)) {
      return { results: raw.map((r) => this.mapAdminPaymentDto(r)), count: raw.length };
    }
    const results = (raw.results || []).map((r) => this.mapAdminPaymentDto(r));
    return { results, count: raw.count ?? results.length };
  }

  async fetchAdminPaymentDetail(id: string): Promise<AdminPaymentRecord> {
    const raw = await firstValueFrom(
      this.http.get<Record<string, unknown>>(
        `${this.base}/payments/admin/${encodeURIComponent(id)}/`,
      ),
    );
    return this.mapAdminPaymentDto(raw);
  }

  async reconcileAdminPayment(
    id: string,
    payload: { action: AdminPaymentReconcileAction; notes?: string; reference?: string },
  ): Promise<AdminPaymentReconcileResult> {
    const raw = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.base}/payments/admin/${encodeURIComponent(id)}/reconcile/`,
        payload,
      ),
    );
    return {
      status: String(raw['status'] ?? ''),
      reconciled: Boolean(raw['reconciled']),
      message: String(raw['message'] ?? ''),
      payment: this.mapAdminPaymentDto((raw['payment'] ?? {}) as Record<string, unknown>),
    };
  }

  async fetchAdminOrders(params?: {
    status?: string;
    payment_status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminOrderSummary>> {
    let httpParams = new HttpParams();
    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.payment_status && params.payment_status !== 'ALL') {
      httpParams = httpParams.set('payment_status', params.payment_status);
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const res = await this.withDevelopmentFallback(
      async () => {
        const raw = await firstValueFrom(
          this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
            `${this.base}/orders/admin/`,
            { params: httpParams },
          ),
        );
        if (Array.isArray(raw)) {
          return { results: raw.map(mapAdminOrderSummaryDto), count: raw.length };
        }
        const results = (raw.results || []).map(mapAdminOrderSummaryDto);
        return { results, count: raw.count ?? results.length };
      },
      () => fixtureOrders(params),
    );
    return res;
  }

  async fetchAdminOrderDetail(orderNumber: string): Promise<AdminOrderDetail> {
    return this.withDevelopmentFallback(
      async () =>
        mapAdminOrderDetailDto(
          await firstValueFrom(
            this.http.get<Record<string, unknown>>(
              `${this.base}/orders/admin/${encodeURIComponent(orderNumber)}/`,
            ),
          ),
        ),
      () => fixtureOrderDetail(orderNumber),
    );
  }

  async updateAdminOrderStatus(
    orderNumber: string,
    payload: { status?: string; payment_status?: string; notes?: string },
  ): Promise<AdminOrderDetail> {
    return this.withDevelopmentFallback(
      async () =>
        mapAdminOrderDetailDto(
          await firstValueFrom(
            this.http.patch<Record<string, unknown>>(
              `${this.base}/orders/admin/${encodeURIComponent(orderNumber)}/status/`,
              payload,
            ),
          ),
        ),
      () => updateFixtureOrder(orderNumber, payload),
    );
  }

  async fetchInventory(params?: {
    status?: string;
    lowStock?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminInventoryItem>> {
    let httpParams = new HttpParams();
    if (params?.status && params.status !== 'all') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.lowStock) {
      httpParams = httpParams.set('low_stock', 'true');
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const res = await this.withDevelopmentFallback(
      async () => {
        const raw = await firstValueFrom(
          this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
            `${this.base}/inventory/admin/`,
            { params: httpParams },
          ),
        );
        if (Array.isArray(raw)) {
          return { results: raw.map(mapAdminInventoryItemDto), count: raw.length };
        }
        const results = (raw.results || []).map(mapAdminInventoryItemDto);
        return { results, count: raw.count ?? results.length };
      },
      () => fixtureInventory(params),
    );
    return res;
  }

  async adjustStock(payload: StockAdjustmentPayload): Promise<Record<string, unknown>> {
    return this.withDevelopmentFallback(
      () => firstValueFrom(this.http.post<Record<string, unknown>>(`${this.base}/inventory/admin/adjust/`, payload)),
      () => adjustFixtureStock(payload),
    );
  }

  async fetchStockMovements(params?: {
    movement_type?: string;
    sku?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<StockMovement>> {
    let httpParams = new HttpParams();
    if (params?.movement_type && params.movement_type !== 'all') {
      httpParams = httpParams.set('movement_type', params.movement_type);
    }
    if (params?.sku) {
      httpParams = httpParams.set('sku', params.sku);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const res = await this.withDevelopmentFallback(
      async () => {
        const raw = await firstValueFrom(
          this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
            `${this.base}/inventory/admin/movements/`,
            { params: httpParams },
          ),
        );
        if (Array.isArray(raw)) {
          return { results: raw.map(mapStockMovementDto), count: raw.length };
        }
        const results = (raw.results || []).map(mapStockMovementDto);
        return { results, count: raw.count ?? results.length };
      },
      () => fixtureMovements(params),
    );
    return res;
  }

  async fetchCategories(): Promise<AdminCategory[]> {
    const res = await this.withDevelopmentFallback(
      () => firstValueFrom(
        this.http.get<PaginatedResponse<AdminCategory> | AdminCategory[]>(
          `${this.base}/catalog/categories/`,
        ),
      ),
      () => ADMIN_CATEGORY_FIXTURES.map((category) => ({ ...category })),
    );
    return Array.isArray(res) ? res : res.results || [];
  }

  async fetchAdminCategories(params?: {
    search?: string;
    department?: string;
    is_active?: string;
  }): Promise<AdminCategory[]> {
    let httpParams = new HttpParams();
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.department && params.department !== 'all') {
      httpParams = httpParams.set('department', params.department);
    }
    if (params?.is_active && params.is_active !== 'all') {
      httpParams = httpParams.set('is_active', params.is_active);
    }
    const res = await this.withDevelopmentFallback(
      () =>
        firstValueFrom(
          this.http.get<PaginatedResponse<AdminCategory> | AdminCategory[]>(
            `${this.base}/catalog/admin/categories/`,
            { params: httpParams },
          ),
        ),
      () => ADMIN_CATEGORY_FIXTURES.map((category) => ({ ...category })),
    );
    return Array.isArray(res) ? res : res.results || [];
  }

  async createAdminCategory(payload: AdminCategoryPayload): Promise<AdminCategory> {
    return firstValueFrom(
      this.http.post<AdminCategory>(`${this.base}/catalog/admin/categories/`, payload),
    );
  }

  async updateAdminCategory(
    id: number,
    payload: Partial<AdminCategoryPayload>,
  ): Promise<AdminCategory> {
    return firstValueFrom(
      this.http.patch<AdminCategory>(`${this.base}/catalog/admin/categories/${id}/`, payload),
    );
  }

  async deleteAdminCategory(id: number): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`${this.base}/catalog/admin/categories/${id}/`),
    );
  }

  async fetchAdminProducts(params?: {
    search?: string;
    department?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminProduct>> {
    let httpParams = new HttpParams();
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.department && params.department !== 'ALL') {
      httpParams = httpParams.set('department', params.department);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const res = await this.withDevelopmentFallback(
      () => firstValueFrom(this.http.get<PaginatedResponse<AdminProduct> | AdminProduct[]>(
        `${this.base}/catalog/admin/products/`, { params: httpParams },
      )),
      () => fixtureProducts(params),
    );
    if (Array.isArray(res)) {
      return { results: res, count: res.length };
    }
    return { results: res.results || [], count: res.count ?? res.results?.length ?? 0 };
  }

  async fetchAdminProductDetail(id: number | string): Promise<AdminProduct> {
    return this.withDevelopmentFallback(
      () => firstValueFrom(this.http.get<AdminProduct>(`${this.base}/catalog/admin/products/${id}/`)),
      () => fixtureProductDetail(id),
    );
  }

  async createAdminProduct(payload: Record<string, unknown>): Promise<AdminProduct> {
    return this.withDevelopmentFallback(
      () => firstValueFrom(this.http.post<AdminProduct>(`${this.base}/catalog/admin/products/`, payload)),
      () => saveFixtureProduct(payload),
    );
  }

  async updateAdminProduct(
    id: number | string,
    payload: Record<string, unknown>,
  ): Promise<AdminProduct> {
    return this.withDevelopmentFallback(
      () => firstValueFrom(this.http.put<AdminProduct>(`${this.base}/catalog/admin/products/${id}/`, payload)),
      () => saveFixtureProduct(payload, id),
    );
  }

  async patchAdminProduct(
    id: number | string,
    payload: Record<string, unknown>,
  ): Promise<AdminProduct> {
    return this.withDevelopmentFallback(
      () => firstValueFrom(this.http.patch<AdminProduct>(`${this.base}/catalog/admin/products/${id}/`, payload)),
      () => patchFixtureProduct(id, payload),
    );
  }

  private mapAdminCourierDto(raw: Record<string, unknown>): AdminCourierRecord {
    const rawLat = raw['current_lat'] ?? raw['currentLat'];
    const rawLng = raw['current_lng'] ?? raw['currentLng'];
    const parsedLat = rawLat !== null && rawLat !== undefined && rawLat !== '' ? Number(rawLat) : null;
    const parsedLng = rawLng !== null && rawLng !== undefined && rawLng !== '' ? Number(rawLng) : null;
    const rawUserId = raw['user_id'] ?? raw['userId'];
    return {
      id: Number(raw['id'] ?? 0),
      userId: rawUserId !== null && rawUserId !== undefined && rawUserId !== '' ? Number(rawUserId) : null,
      name: String(raw['name'] ?? ''),
      phone: String(raw['phone'] ?? ''),
      vehicleType: String(raw['vehicle_type'] ?? raw['vehicleType'] ?? 'Motorbike'),
      plateNumber: String(raw['plate_number'] ?? raw['plateNumber'] ?? ''),
      zone: String(raw['zone'] ?? 'Phnom Penh'),
      status: String(raw['status'] ?? 'AVAILABLE'),
      isActive: raw['is_active'] !== undefined ? Boolean(raw['is_active']) : Boolean(raw['isActive'] ?? true),
      currentLat: parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null,
      currentLng: parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null,
      activeShipmentsCount:
        Number(raw['active_shipments_count'] ?? raw['activeShipmentsCount'] ?? 0) || 0,
      createdAt: String(raw['created_at'] ?? raw['createdAt'] ?? ''),
      updatedAt: String(raw['updated_at'] ?? raw['updatedAt'] ?? ''),
    };
  }

  async fetchAdminCouriers(params?: {
    status?: string;
    zone?: string;
    is_active?: string;
    search?: string;
  }): Promise<AdminCourierRecord[]> {
    let httpParams = new HttpParams();
    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.zone) {
      httpParams = httpParams.set('zone', params.zone);
    }
    if (params?.is_active && params.is_active !== 'all') {
      httpParams = httpParams.set('is_active', params.is_active);
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }

    const raw = await firstValueFrom(
      this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
        `${this.base}/orders/admin/couriers/`,
        { params: httpParams },
      ),
    );
    const list = Array.isArray(raw) ? raw : raw.results || [];
    return list.map((item) => this.mapAdminCourierDto(item));
  }

  async createAdminCourier(payload: AdminCourierPayload): Promise<AdminCourierRecord> {
    const raw = await firstValueFrom(
      this.http.post<Record<string, unknown>>(`${this.base}/orders/admin/couriers/`, payload),
    );
    return this.mapAdminCourierDto(raw);
  }

  async updateAdminCourier(
    id: number,
    payload: Partial<AdminCourierPayload>,
  ): Promise<AdminCourierRecord> {
    const raw = await firstValueFrom(
      this.http.patch<Record<string, unknown>>(
        `${this.base}/orders/admin/couriers/${id}/`,
        payload,
      ),
    );
    return this.mapAdminCourierDto(raw);
  }

  async deleteAdminCourier(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.base}/orders/admin/couriers/${id}/`));
  }

  async assignShipmentCourier(
    trackingNumber: string,
    payload: { courier_id: number; status?: AssignShipmentStage },
  ): Promise<DeliveryShipment> {
    const raw = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.base}/orders/admin/shipments/${encodeURIComponent(trackingNumber)}/assign/`,
        payload,
      ),
    );
    return mapDeliveryShipmentDto(raw);
  }

  private mapAdminCustomerDto(raw: Record<string, unknown>): AdminCustomerRecord {
    const firstName = String(raw['first_name'] ?? raw['firstName'] ?? '').trim();
    const lastName = String(raw['last_name'] ?? raw['lastName'] ?? '').trim();
    const username = String(raw['username'] ?? '').trim();
    const email = String(raw['email'] ?? '').trim();
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || username || email || 'Customer';
    const rawAddresses = Array.isArray(raw['addresses']) ? raw['addresses'] : [];
    const addresses: UserAddress[] = rawAddresses.map((addr) => {
      const a = addr as Record<string, unknown>;
      return {
        id: a['id'] !== undefined ? Number(a['id']) : undefined,
        fullName: String(a['full_name'] ?? a['fullName'] ?? ''),
        phone: String(a['phone'] ?? ''),
        telegram: String(a['telegram'] ?? ''),
        cityProvince: String(a['city_province'] ?? a['cityProvince'] ?? ''),
        khanDistrict: String(a['khan_district'] ?? a['khanDistrict'] ?? ''),
        sangkatCommune: String(a['sangkat_commune'] ?? a['sangkatCommune'] ?? ''),
        streetAddress: String(a['street_address'] ?? a['streetAddress'] ?? ''),
        landmark: String(a['landmark'] ?? ''),
        isDefault: Boolean(a['is_default'] ?? a['isDefault'] ?? false),
      };
    });

    return {
      id: Number(raw['id'] ?? 0),
      email,
      username,
      firstName,
      lastName,
      fullName,
      phone: String(raw['phone'] ?? ''),
      telegram: String(raw['telegram'] ?? ''),
      role: (String(raw['role'] ?? 'customer') as UserRole) || 'customer',
      isActive: raw['is_active'] !== undefined ? Boolean(raw['is_active']) : Boolean(raw['isActive'] ?? true),
      dateJoined: String(raw['date_joined'] ?? raw['dateJoined'] ?? ''),
      addresses,
    };
  }

  async fetchAdminCustomers(params?: {
    search?: string;
    is_active?: string;
    city_province?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminCustomerRecord>> {
    let httpParams = new HttpParams();
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.is_active && params.is_active !== 'all') {
      httpParams = httpParams.set('is_active', params.is_active);
    }
    if (params?.city_province && params.city_province !== 'ALL') {
      httpParams = httpParams.set('city_province', params.city_province);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const raw = await firstValueFrom(
      this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
        `${this.base}/users/admin/customers/`,
        { params: httpParams },
      ),
    );
    if (Array.isArray(raw)) {
      return { results: raw.map((item) => this.mapAdminCustomerDto(item)), count: raw.length };
    }
    const results = (raw.results || []).map((item) => this.mapAdminCustomerDto(item));
    return { results, count: raw.count ?? results.length };
  }

  async fetchSalesBreakdown(
    range: AnalyticsRange | 'all' = '30d',
  ): Promise<AdminSalesBreakdownResponse> {
    const params = new HttpParams().set('range', range);
    const raw = await firstValueFrom(
      this.http.get<Record<string, unknown>>(`${this.base}/orders/admin/analytics/breakdown/`, {
        params,
      }),
    );
    const summaryRaw = (raw['summary'] ?? {}) as Record<string, unknown>;
    const pmRaw = Array.isArray(raw['by_payment_method']) ? raw['by_payment_method'] : [];
    const provRaw = Array.isArray(raw['by_province']) ? raw['by_province'] : [];
    const skuRaw = Array.isArray(raw['top_skus']) ? raw['top_skus'] : [];

    return {
      range: String(raw['range'] ?? range),
      startDate: (raw['start_date'] ?? null) as string | null,
      endDate: String(raw['end_date'] ?? ''),
      summary: {
        totalOrders: Number(summaryRaw['total_orders'] ?? 0) || 0,
        paidOrders: Number(summaryRaw['paid_orders'] ?? 0) || 0,
        cancelledOrders: Number(summaryRaw['cancelled_orders'] ?? 0) || 0,
        totalRevenueUsd: Number(summaryRaw['total_revenue_usd'] ?? 0) || 0,
        averageOrderValueUsd: Number(summaryRaw['average_order_value_usd'] ?? 0) || 0,
      },
      byPaymentMethod: pmRaw.map((item) => {
        const r = item as Record<string, unknown>;
        return {
          paymentMethod: String(r['payment_method'] ?? ''),
          ordersCount: Number(r['orders_count'] ?? 0) || 0,
          paidOrdersCount: Number(r['paid_orders_count'] ?? 0) || 0,
          revenueUsd: Number(r['revenue_usd'] ?? 0) || 0,
        };
      }),
      byProvince: provRaw.map((item) => {
        const r = item as Record<string, unknown>;
        return {
          cityProvince: String(r['city_province'] ?? 'Unknown'),
          ordersCount: Number(r['orders_count'] ?? 0) || 0,
          revenueUsd: Number(r['revenue_usd'] ?? 0) || 0,
        };
      }),
      topSkus: skuRaw.map((item) => {
        const r = item as Record<string, unknown>;
        return {
          sku: String(r['sku'] ?? ''),
          productTitle: String(r['product_title'] ?? ''),
          unitsSold: Number(r['units_sold'] ?? 0) || 0,
          revenueUsd: Number(r['revenue_usd'] ?? 0) || 0,
        };
      }),
    };
  }

  async fetchInventoryValuation(): Promise<AdminInventoryValuationResponse> {
    const raw = await firstValueFrom(
      this.http.get<Record<string, unknown>>(`${this.base}/inventory/admin/valuation/`),
    );
    const deptRaw = Array.isArray(raw['by_department']) ? raw['by_department'] : [];
    return {
      totalSkus: Number(raw['total_skus'] ?? 0) || 0,
      inStockSkus: Number(raw['in_stock_skus'] ?? 0) || 0,
      lowStockSkus: Number(raw['low_stock_skus'] ?? 0) || 0,
      outOfStockSkus: Number(raw['out_of_stock_skus'] ?? 0) || 0,
      totalUnits: Number(raw['total_units'] ?? 0) || 0,
      totalRetailValueUsd: Number(raw['total_retail_value_usd'] ?? 0) || 0,
      totalRetailValueKhr: Number(raw['total_retail_value_khr'] ?? 0) || 0,
      lowStockThreshold: Number(raw['low_stock_threshold'] ?? 5) || 5,
      byDepartment: deptRaw.map((item) => {
        const r = item as Record<string, unknown>;
        return {
          department: String(r['department'] ?? 'all'),
          skuCount: Number(r['sku_count'] ?? 0) || 0,
          totalUnits: Number(r['total_units'] ?? 0) || 0,
          retailValueUsd: Number(r['retail_value_usd'] ?? 0) || 0,
        };
      }),
    };
  }

  private mapShippingMethodDto(raw: Record<string, unknown>): AdminShippingMethodRecord {
    return {
      id: Number(raw['id'] ?? 0),
      code: String(raw['code'] ?? ''),
      name: String(raw['name'] ?? ''),
      rateUsd: Number(raw['rate_usd'] ?? raw['rateUsd'] ?? 0) || 0,
      estimatedDeliveryDays: String(
        raw['estimated_delivery_days'] ?? raw['estimatedDeliveryDays'] ?? '',
      ),
      isActive:
        raw['is_active'] !== undefined ? Boolean(raw['is_active']) : Boolean(raw['isActive'] ?? true),
      updatedAt: String(raw['updated_at'] ?? raw['updatedAt'] ?? ''),
    };
  }

  async fetchAdminShippingMethods(): Promise<AdminShippingMethodRecord[]> {
    const raw = await firstValueFrom(
      this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
        `${this.base}/orders/admin/shipping-methods/`,
      ),
    );
    const list = Array.isArray(raw) ? raw : raw.results || [];
    return list.map((item) => this.mapShippingMethodDto(item));
  }

  async updateAdminShippingMethod(
    id: number,
    payload: Partial<AdminShippingMethodPayload>,
  ): Promise<AdminShippingMethodRecord> {
    const raw = await firstValueFrom(
      this.http.patch<Record<string, unknown>>(
        `${this.base}/orders/admin/shipping-methods/${id}/`,
        payload,
      ),
    );
    return this.mapShippingMethodDto(raw);
  }

  private mapStaffUserDto(raw: Record<string, unknown>): AdminStaffUserRecord {
    const firstName = String(raw['first_name'] ?? raw['firstName'] ?? '').trim();
    const lastName = String(raw['last_name'] ?? raw['lastName'] ?? '').trim();
    const username = String(raw['username'] ?? '').trim();
    const email = String(raw['email'] ?? '').trim();
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || username || email || 'User';
    return {
      id: Number(raw['id'] ?? 0),
      email,
      username,
      firstName,
      lastName,
      fullName,
      phone: String(raw['phone'] ?? ''),
      telegram: String(raw['telegram'] ?? ''),
      role: (String(raw['role'] ?? 'customer') as UserRole) || 'customer',
      isStaff: Boolean(raw['is_staff'] ?? raw['isStaff'] ?? false),
      isSuperuser: Boolean(raw['is_superuser'] ?? raw['isSuperuser'] ?? false),
      isActive:
        raw['is_active'] !== undefined ? Boolean(raw['is_active']) : Boolean(raw['isActive'] ?? true),
      dateJoined: String(raw['date_joined'] ?? raw['dateJoined'] ?? ''),
    };
  }

  async fetchCurrentStaffProfile(): Promise<AdminStaffUserRecord> {
    const raw = await firstValueFrom(
      this.http.get<Record<string, unknown>>(`${this.base}/users/me/`),
    );
    return this.mapStaffUserDto(raw);
  }

  async updateCurrentStaffProfile(payload: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    telegram?: string;
  }): Promise<AdminStaffUserRecord> {
    const raw = await firstValueFrom(
      this.http.patch<Record<string, unknown>>(`${this.base}/users/me/`, payload),
    );
    return this.mapStaffUserDto(raw);
  }

  async changeStaffPassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return firstValueFrom(
      this.http.post<{ message: string }>(`${this.base}/auth/password/change/`, payload),
    );
  }

  async probeServiceReadiness(): Promise<ServiceReadinessProbe[]> {
    const targets: Array<{ key: string; name: string; url: string; skipAuth?: boolean }> = [
      { key: 'user', name: 'User & Auth Service', url: `${this.base}/users/me/` },
      {
        key: 'product',
        name: 'Product & Inventory Service',
        url: `${this.base}/catalog/categories/`,
        skipAuth: true,
      },
      { key: 'order', name: 'Order & Dispatch Service', url: `${this.base}/orders/admin/stats/` },
      { key: 'payment', name: 'Payment & KHQR Service', url: `${this.base}/payments/admin/stats/` },
      { key: 'notification', name: 'Notification Service', url: `${this.base}/notifications/` },
    ];

    return Promise.all(
      targets.map(async (target) => {
        const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
        try {
          await firstValueFrom(
            this.http.get(target.url, {
              context: target.skipAuth ? new HttpContext().set(SKIP_ADMIN_AUTH, true) : undefined,
            }),
          );
          const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
          return {
            key: target.key,
            name: target.name,
            endpoint: target.url,
            healthy: true,
            latencyMs: Math.max(1, Math.round(ended - started)),
            detail: 'Responding normally',
          };
        } catch (err) {
          const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const detail = err instanceof Error ? err.message : 'Unreachable';
          return {
            key: target.key,
            name: target.name,
            endpoint: target.url,
            healthy: false,
            latencyMs: Math.max(1, Math.round(ended - started)),
            detail,
          };
        }
      }),
    );
  }

  async fetchAdminStaffUsers(params?: {
    role?: string;
    search?: string;
    is_active?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResponse<AdminStaffUserRecord>> {
    let httpParams = new HttpParams();
    if (params?.role && params.role !== 'all') {
      httpParams = httpParams.set('role', params.role);
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.is_active && params.is_active !== 'all') {
      httpParams = httpParams.set('is_active', params.is_active);
    }
    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', String(params.limit));
    }
    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', String(params.offset));
    }

    const raw = await firstValueFrom(
      this.http.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(
        `${this.base}/users/admin/staff/`,
        { params: httpParams },
      ),
    );
    if (Array.isArray(raw)) {
      return { results: raw.map((item) => this.mapStaffUserDto(item)), count: raw.length };
    }
    const results = (raw.results || []).map((item) => this.mapStaffUserDto(item));
    return { results, count: raw.count ?? results.length };
  }

  async createAdminStaffUser(payload: AdminStaffCreatePayload): Promise<AdminStaffUserRecord> {
    const raw = await firstValueFrom(
      this.http.post<Record<string, unknown>>(`${this.base}/users/admin/staff/`, payload),
    );
    return this.mapStaffUserDto(raw);
  }

  async updateAdminUserRole(
    id: number,
    payload: {
      role?: UserRole;
      is_staff?: boolean;
      is_superuser?: boolean;
      is_active?: boolean;
    },
  ): Promise<AdminStaffUserRecord> {
    const raw = await firstValueFrom(
      this.http.patch<Record<string, unknown>>(`${this.base}/users/admin/users/${id}/role/`, payload),
    );
    return this.mapStaffUserDto(raw);
  }
}
