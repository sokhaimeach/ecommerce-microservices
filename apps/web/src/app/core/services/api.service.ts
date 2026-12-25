import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Audience,
  CartItem,
  Customer,
  DeliveryShipment,
  Department,
  Order,
  PaymentMethod,
  Product,
  ProductVariant,
  ShippingMethod,
  Subcategory,
} from '@ec/types';
import { environment } from '../../../environments/environment';
import { getCatalogFixtureDetail, getCatalogFixtures } from '../data/catalog-fixtures';

interface DjangoVariantResponse {
  id: number;
  sku: string;
  size?: string;
  color?: string;
  color_hex?: string;
  price: string | number;
  stock: number;
  is_default?: boolean;
  is_active?: boolean;
}

interface DjangoTimelineEventResponse {
  id: number;
  status: string;
  title: string;
  description: string;
  location: string;
  occurred_at: string;
}

interface DjangoProductResponse {
  id: number;
  slug: string;
  title: string;
  description?: string;
  price: string | number;
  thumbnail: string;
  category?: { name: string; slug: string } | string;
  category_name?: string;
  department?: string;
  audience?: string;
  subcategory?: string;
  fabric?: string;
  total_stock?: number;
  stock?: number;
  variants?: DjangoVariantResponse[];
}

export interface CheckoutApiResponse {
  order: {
    id: string;
    order_number: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    customer_telegram?: string;
    city_province: string;
    khan_district?: string;
    sangkat_commune?: string;
    street_address: string;
    landmark?: string;
    subtotal: string | number;
    shipping_cost: string | number;
    tax: string | number;
    total_usd: string | number;
    total_khr: number;
    status: string;
    payment_status: string;
    guest_access_token?: string;
    tracking_number?: string;
    created_at: string;
  };
  payment?: {
    id: string;
    method: string;
    status: string;
    amount_usd: string;
    amount_khr: number;
    khqr_payload: string;
    khqr_md5: string;
  };
}

interface DjangoOrderResponse {
  order_number: string;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_telegram?: string;
  street_address: string;
  khan_district?: string;
  city_province: string;
  sangkat_commune?: string;
  landmark?: string;
  shipping_method?: { code?: string };
  shipping_cost: string;
  payments?: Array<{ payment_method?: string }>;
  order_notes?: string;
  subtotal: string;
  tax?: string;
  total_usd: string;
  total_khr?: number;
  tracking_number?: string;
  status: string;
  payment_status?: string;
  items?: Array<{
    sku?: string;
    variant?: { product_id?: number; id?: number };
    size?: string;
    color?: string;
    product_title?: string;
    unit_price: string;
    quantity: number;
  }>;
}

interface DjangoTrackingResponse {
  id: string;
  order_number: string;
  tracking_number: string;
  courier_name: string;
  courier_phone: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_info?: string;
  status: DeliveryShipment['status'];
  shipping_method_code: string;
  destination_city: string;
  destination_address: string;
  recipient_name: string;
  recipient_phone: string;
  origin_lat?: string;
  origin_lng?: string;
  dest_lat?: string;
  dest_lng?: string;
  current_lat?: string;
  current_lng?: string;
  heading?: number;
  speed?: number;
  estimated_delivery_at?: string;
  dispatched_at?: string;
  delivered_at?: string;
  timeline?: DjangoTimelineEventResponse[];
  created_at: string;
  updated_at: string;
}

export function transformDjangoProduct(item: DjangoProductResponse): Product {
  const variants: ProductVariant[] = (item.variants || []).map((v) => ({
    id: v.id,
    productId: item.id,
    sku: v.sku,
    size: v.size,
    color: v.color,
    colorHex: v.color_hex,
    price: typeof v.price === 'string' ? parseFloat(v.price) : v.price,
    stock: v.stock,
    isDefault: v.is_default,
    thumbnail: item.thumbnail,
  }));

  const sizes = Array.from(
    new Set(variants.map((v) => v.size).filter((s): s is string => Boolean(s))),
  );
  const categoryName =
    typeof item.category === 'object'
      ? item.category.name
      : item.category_name || item.category || 'Clothes';

  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    description: item.description || '',
    price: typeof item.price === 'string' ? parseFloat(item.price) : item.price,
    stock: item.total_stock ?? item.stock ?? 20,
    thumbnail: item.thumbnail,
    category: categoryName,
    department: item.department as Department | undefined,
    audience: item.audience as Audience | undefined,
    subcategory: item.subcategory as Subcategory | undefined,
    fabric: item.fabric,
    sizes: sizes.length > 0 ? sizes : undefined,
    variants: variants.length > 0 ? variants : undefined,
  };
}

export interface CatalogQueryParams {
  department?: string;
  audience?: string;
  category?: string;
  subcategory?: string;
  search?: string;
  sort?: string;
  size?: string;
  in_stock?: string | boolean;
  page?: number;
  page_size?: number;
}

export interface CatalogPageResult {
  readonly items: readonly Product[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  readonly catalogSource = signal<'api' | 'fixtures'>('api');

  async fetchCatalogPage(params?: CatalogQueryParams): Promise<CatalogPageResult> {
    const page = params?.page && params.page > 0 ? params.page : 1;
    const pageSize = params?.page_size && params.page_size > 0 ? params.page_size : 12;

    try {
      let httpParams = new HttpParams()
        .set('page', String(page))
        .set('page_size', String(pageSize));
      if (params) {
        Object.entries(params).forEach(([key, val]) => {
          if (
            key !== 'page' &&
            key !== 'page_size' &&
            val !== undefined &&
            val !== null &&
            val !== '' &&
            val !== 'all'
          ) {
            httpParams = httpParams.set(key, String(val));
          }
        });
      }

      const data = await firstValueFrom(
        this.http.get<
          | { count?: number; results?: DjangoProductResponse[] }
          | DjangoProductResponse[]
        >(`${this.base}/catalog/products/`, { params: httpParams }),
      );

      this.catalogSource.set('api');
      if (Array.isArray(data)) {
        const mapped = data.map(transformDjangoProduct);
        return {
          items: mapped,
          total: mapped.length,
          page,
          pageSize,
        };
      }

      const results = (data.results || []).map(transformDjangoProduct);
      const total = typeof data.count === 'number' ? data.count : results.length;
      return {
        items: results,
        total,
        page,
        pageSize,
      };
    } catch (error) {
      if (!environment.production && environment.enableOfflineFixtures) {
        this.catalogSource.set('fixtures');
        const all = getCatalogFixtures({
          department: params?.department,
          audience: params?.audience,
          category: params?.category,
          subcategory: params?.subcategory,
          search: params?.search,
          sort: params?.sort,
        });
        const start = (page - 1) * pageSize;
        return {
          items: all.slice(start, start + pageSize),
          total: all.length,
          page,
          pageSize,
        };
      }
      throw error;
    }
  }

  async fetchCatalogProducts(params?: {
    department?: string;
    audience?: string;
    category?: string;
    subcategory?: string;
    search?: string;
    sort?: string;
  }): Promise<Product[]> {
    try {
      let httpParams = new HttpParams();
      if (params) {
        Object.entries(params).forEach(([key, val]) => {
          if (val && val !== 'all') {
            httpParams = httpParams.set(key, val);
          }
        });
      }
      const data = await firstValueFrom(
        this.http.get<{ results?: DjangoProductResponse[] } | DjangoProductResponse[]>(
          `${this.base}/catalog/products/`,
          { params: httpParams },
        ),
      );
      const results = Array.isArray(data) ? data : data.results || [];
      this.catalogSource.set('api');
      return results.map(transformDjangoProduct);
    } catch (error) {
      if (!environment.production && environment.enableOfflineFixtures) {
        this.catalogSource.set('fixtures');
        console.warn('Catalog API unavailable; using development fixtures.', error);
        return getCatalogFixtures(params);
      }
      console.error('Failed to fetch catalog from backend microservice:', error);
      return [];
    }
  }

  async fetchProductDetail(slugOrId: string | number): Promise<Product | null> {
    try {
      const data = await firstValueFrom(
        this.http.get<DjangoProductResponse>(`${this.base}/catalog/products/${slugOrId}/`),
      );
      return transformDjangoProduct(data);
    } catch (error) {
      if (!environment.production && environment.enableOfflineFixtures) {
        this.catalogSource.set('fixtures');
        console.warn(
          `Product API unavailable; using development fixture for "${slugOrId}".`,
          error,
        );
        return getCatalogFixtureDetail(slugOrId);
      }
      console.error(`Failed to fetch product "${slugOrId}" from backend:`, error);
      return null;
    }
  }

  async fetchShippingMethods(): Promise<Record<string, unknown>[]> {
    try {
      return await firstValueFrom(
        this.http.get<Record<string, unknown>[]>(`${this.base}/orders/shipping-methods/`),
      );
    } catch (err) {
      console.error('Failed to fetch shipping methods from backend:', err);
      return [];
    }
  }

  async fetchCategories(): Promise<Record<string, unknown>[]> {
    try {
      return await firstValueFrom(
        this.http.get<Record<string, unknown>[]>(`${this.base}/catalog/categories/`),
      );
    } catch (err) {
      console.error('Failed to fetch categories from backend:', err);
      return [];
    }
  }

  async submitOrderCheckout(payload: {
    customer: Customer;
    items: CartItem[];
  }): Promise<CheckoutApiResponse> {
    const backendItems = payload.items.map((item) => {
      const variantId = item.variantId || item.productId;
      return {
        variant_id: variantId,
        quantity: item.quantity,
        product_title: item.title,
        sku: item.sku || `SKU-${variantId}`,
        size: item.selectedSize || '',
        color: item.selectedColor || '',
        unit_price: Number(item.price.toFixed(2)),
      };
    });

    const bodyData = {
      name: payload.customer.name,
      email: payload.customer.email,
      phone: payload.customer.phone,
      telegram: payload.customer.telegram || '',
      city_province: payload.customer.cityProvince,
      khan_district: payload.customer.khanDistrict || '',
      sangkat_commune: payload.customer.sangkatCommune || '',
      street_address: payload.customer.streetAddress,
      landmark: payload.customer.landmark || '',
      shipping_method: payload.customer.shippingMethod || 'phnom_penh_express',
      payment_method: (payload.customer.paymentMethod || 'khqr').toUpperCase(),
      order_notes: payload.customer.orderNotes || '',
      items: backendItems,
    };

    const backendData = await firstValueFrom(
      this.http.post<{
        order: CheckoutApiResponse['order'] & { guest_access_token?: string };
        guest_access_token?: string;
        message?: string;
      }>(`${this.base}/orders/checkout/`, bodyData),
    );

    const order = backendData.order;
    if (!order.guest_access_token && backendData.guest_access_token) {
      order.guest_access_token = backendData.guest_access_token;
    }

    let paymentRecord: CheckoutApiResponse['payment'] | undefined = undefined;
    try {
      const paymentMethodUpper = (payload.customer.paymentMethod || 'khqr').toUpperCase();
      paymentRecord = await firstValueFrom(
        this.http.post<CheckoutApiResponse['payment']>(`${this.base}/payments/`, {
          order_id: order.id,
          order_number: order.order_number,
          payment_method: paymentMethodUpper,
          amount_usd:
            typeof order.total_usd === 'string'
              ? order.total_usd
              : Number(order.total_usd).toFixed(2),
          amount_khr: order.total_khr || Math.round(Number(order.total_usd) * 4100),
        }),
      );
    } catch (payErr) {
      console.warn('Error creating payment record in payment-service:', payErr);
    }

    return { order, payment: paymentRecord };
  }

  async checkPaymentStatus(paymentId: string): Promise<{
    payment_id: string;
    order_number: string;
    status: 'PENDING' | 'COMPLETED' | 'FAILED';
    amount_usd: string;
    amount_khr: number;
    khqr_payload?: string;
    khqr_md5?: string;
    paid_at?: string;
  }> {
    return firstValueFrom(
      this.http.get<{
        payment_id: string;
        order_number: string;
        status: 'PENDING' | 'COMPLETED' | 'FAILED';
        amount_usd: string;
        amount_khr: number;
        khqr_payload?: string;
        khqr_md5?: string;
        paid_at?: string;
      }>(`${this.base}/payments/${paymentId}/status/`),
    );
  }

  async verifyPayment(paymentId: string): Promise<{
    payment_id?: string;
    status?: 'PENDING' | 'COMPLETED' | 'FAILED';
    order_number?: string;
    detail?: string;
  }> {
    return firstValueFrom(
      this.http.post<{
        payment_id?: string;
        status?: 'PENDING' | 'COMPLETED' | 'FAILED';
        order_number?: string;
        detail?: string;
      }>(`${this.base}/payments/${paymentId}/verify/`, {}),
    );
  }

  async sandboxConfirmPayment(paymentId: string): Promise<{
    payment_id?: string;
    status?: 'PENDING' | 'COMPLETED' | 'FAILED';
    order_number?: string;
  }> {
    return firstValueFrom(
      this.http.post<{
        payment_id?: string;
        status?: 'PENDING' | 'COMPLETED' | 'FAILED';
        order_number?: string;
      }>(`${this.base}/payments/${paymentId}/sandbox-confirm/`, {}),
    );
  }

  async mergeServerCart(): Promise<Record<string, unknown> | null> {
    try {
      return await firstValueFrom(
        this.http.post<Record<string, unknown>>(`${this.base}/cart/merge/`, {}),
      );
    } catch {
      return null;
    }
  }

  async fetchSavedAddresses(): Promise<
    Array<{
      id: number;
      label?: string;
      recipient_name: string;
      phone: string;
      city_province: string;
      khan_district?: string;
      sangkat_commune?: string;
      street_address: string;
      landmark?: string;
      is_default?: boolean;
    }>
  > {
    try {
      const res = await firstValueFrom(
        this.http.get<
          | { results?: Array<Record<string, unknown>> }
          | Array<Record<string, unknown>>
        >(`${this.base}/addresses/`),
      );
      const list = Array.isArray(res) ? res : res.results || [];
      return list as Array<{
        id: number;
        label?: string;
        recipient_name: string;
        phone: string;
        city_province: string;
        khan_district?: string;
        sangkat_commune?: string;
        street_address: string;
        landmark?: string;
        is_default?: boolean;
      }>;
    } catch {
      return [];
    }
  }

  async fetchCurrentUserProfile(): Promise<{
    id: number | string;
    email: string;
    first_name: string;
    last_name: string;
    phone?: string;
    telegram?: string;
  }> {
    return firstValueFrom(
      this.http.get<{
        id: number | string;
        email: string;
        first_name: string;
        last_name: string;
        phone?: string;
        telegram?: string;
      }>(`${this.base}/users/me/`),
    );
  }

  async updateCurrentUserProfile(payload: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    telegram?: string;
  }): Promise<{
    id: number | string;
    email: string;
    first_name: string;
    last_name: string;
    phone?: string;
    telegram?: string;
  }> {
    return firstValueFrom(
      this.http.patch<{
        id: number | string;
        email: string;
        first_name: string;
        last_name: string;
        phone?: string;
        telegram?: string;
      }>(`${this.base}/users/me/`, payload),
    );
  }

  async changePassword(payload: {
    current_password: string;
    new_password: string;
  }): Promise<{ detail?: string; message?: string }> {
    return firstValueFrom(
      this.http.post<{ detail?: string; message?: string }>(
        `${this.base}/auth/password/change/`,
        payload,
      ),
    );
  }

  async createAddress(payload: {
    label?: string;
    recipient_name: string;
    phone: string;
    city_province: string;
    khan_district?: string;
    sangkat_commune?: string;
    street_address: string;
    landmark?: string;
    is_default?: boolean;
  }): Promise<Record<string, unknown>> {
    return firstValueFrom(
      this.http.post<Record<string, unknown>>(`${this.base}/addresses/`, payload),
    );
  }

  async updateAddress(
    id: number,
    payload: Partial<{
      label: string;
      recipient_name: string;
      phone: string;
      city_province: string;
      khan_district: string;
      sangkat_commune: string;
      street_address: string;
      landmark: string;
      is_default: boolean;
    }>,
  ): Promise<Record<string, unknown>> {
    return firstValueFrom(
      this.http.patch<Record<string, unknown>>(`${this.base}/addresses/${id}/`, payload),
    );
  }

  async deleteAddress(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.base}/addresses/${id}/`));
  }

  async fetchCustomerOrders(
    page = 1,
    pageSize = 10,
  ): Promise<{
    items: Array<{
      orderNumber: string;
      createdAt: string;
      status: string;
      paymentStatus: string;
      totalUsd: number;
      totalKhr: number;
      trackingNumber?: string;
      itemCount: number;
    }>;
    total: number;
  }> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('page_size', String(pageSize));
    const data = await firstValueFrom(
      this.http.get<
        | { count?: number; results?: DjangoOrderResponse[] }
        | DjangoOrderResponse[]
      >(`${this.base}/orders/`, { params }),
    );
    const list = Array.isArray(data) ? data : data.results || [];
    const total = Array.isArray(data) ? list.length : (data.count ?? list.length);
    return {
      items: list.map((o) => ({
        orderNumber: o.order_number,
        createdAt: o.created_at,
        status: o.status,
        paymentStatus: o.payment_status || 'PENDING',
        totalUsd: Number.parseFloat(o.total_usd || '0') || 0,
        totalKhr: o.total_khr || Math.round((Number.parseFloat(o.total_usd || '0') || 0) * 4100),
        trackingNumber: o.tracking_number,
        itemCount: (o.items || []).reduce((sum, item) => sum + (item.quantity || 1), 0),
      })),
      total,
    };
  }

  async fetchOrderDetail(orderNumber: string, token?: string): Promise<Order | null> {
    try {
      let orderToken = token;
      if (!orderToken && typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        orderToken = sp.get('token') || undefined;
      }

      const params = orderToken ? new HttpParams().set('token', orderToken) : undefined;
      const data = await firstValueFrom(
        this.http.get<DjangoOrderResponse>(`${this.base}/orders/${orderNumber}/`, { params }),
      );

      return {
        id: data.order_number,
        createdAt: data.created_at,
        customer: {
          name: data.customer_name,
          email: data.customer_email,
          phone: data.customer_phone,
          telegram: data.customer_telegram,
          address: `${data.street_address}, ${data.khan_district ? `${data.khan_district}, ` : ''}${data.city_province}`,
          cityProvince: data.city_province,
          khanDistrict: data.khan_district,
          sangkatCommune: data.sangkat_commune,
          streetAddress: data.street_address,
          landmark: data.landmark,
          shippingMethod: (data.shipping_method?.code as ShippingMethod) || 'phnom_penh_express',
          shippingCost: parseFloat(data.shipping_cost || '0'),
          paymentMethod:
            (data.payments?.[0]?.payment_method?.toLowerCase() as PaymentMethod) || 'khqr',
          orderNotes: data.order_notes,
        },
        items: (data.items || []).map((item) => ({
          id: `${item.sku}`,
          productId: item.variant?.product_id || 1,
          variantId: item.variant?.id,
          sku: item.sku,
          selectedSize: item.size,
          selectedColor: item.color,
          title: item.product_title || 'Apparel Item',
          price: parseFloat(item.unit_price),
          thumbnail: '/collection/ctrl-blazer.webp',
          quantity: item.quantity,
        })),
        subtotal: parseFloat(data.subtotal),
        shippingCost: parseFloat(data.shipping_cost),
        tax: parseFloat(data.tax || '0'),
        total: parseFloat(data.total_usd),
        totalKhr: data.total_khr,
        trackingNumber: data.tracking_number,
        status: (data.status?.toLowerCase() as Order['status']) || 'confirmed',
        paymentStatus: data.payment_status || 'PENDING',
      };
    } catch (err) {
      console.warn(`Could not fetch order ${orderNumber} from backend:`, err);
      return null;
    }
  }

  async fetchDeliveryTracking(trackingNumber: string): Promise<DeliveryShipment | null> {
    try {
      const data = await firstValueFrom(
        this.http.get<DjangoTrackingResponse>(
          `${this.base}/orders/tracking/${encodeURIComponent(trackingNumber)}/`,
        ),
      );
      return {
        id: data.id,
        orderNumber: data.order_number,
        trackingNumber: data.tracking_number,
        courierName: data.courier_name,
        courierPhone: data.courier_phone,
        driverName: data.driver_name,
        driverPhone: data.driver_phone,
        vehicleInfo: data.vehicle_info,
        status: data.status,
        shippingMethodCode: data.shipping_method_code,
        destinationCity: data.destination_city,
        destinationAddress: data.destination_address,
        recipientName: data.recipient_name,
        recipientPhone: data.recipient_phone,
        originLat: parseFloat(data.origin_lat || '11.5761'),
        originLng: parseFloat(data.origin_lng || '104.8988'),
        destLat: parseFloat(data.dest_lat || '11.5564'),
        destLng: parseFloat(data.dest_lng || '104.9282'),
        currentLat: data.current_lat ? parseFloat(data.current_lat) : undefined,
        currentLng: data.current_lng ? parseFloat(data.current_lng) : undefined,
        heading: data.heading,
        speed: data.speed,
        estimatedDeliveryAt: data.estimated_delivery_at,
        dispatchedAt: data.dispatched_at,
        deliveredAt: data.delivered_at,
        timeline: (data.timeline || []).map((ev) => ({
          id: ev.id,
          status: ev.status,
          title: ev.title,
          description: ev.description,
          location: ev.location,
          occurredAt: ev.occurred_at,
        })),
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch (err) {
      console.warn('Could not fetch delivery tracking:', err);
      return null;
    }
  }

  async updateRiderLocation(
    trackingNumber: string,
    coords: {
      latitude: number;
      longitude: number;
      heading?: number | null;
      speed?: number | null;
    },
  ): Promise<boolean> {
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.base}/orders/tracking/${encodeURIComponent(trackingNumber)}/location/`,
          coords,
        ),
      );
      return true;
    } catch {
      return false;
    }
  }

  async fetchRoadRoute(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
  ): Promise<[number, number][]> {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${originLng},${originLat};${destLng},${destLat}` +
      `?overview=full&geometries=geojson`;
    try {
      const data = await firstValueFrom(
        this.http.get<{
          code?: string;
          routes?: Array<{ geometry?: { coordinates?: [number, number][] } }>;
        }>(url),
      );
      if (data?.code !== 'Ok') return [];
      const coords = data?.routes?.[0]?.geometry?.coordinates ?? [];
      return coords.map(([lng, lat]) => [lat, lng] as [number, number]);
    } catch (err) {
      console.error('[fetchRoadRoute] Error fetching road geometry:', err);
      return [];
    }
  }
}
