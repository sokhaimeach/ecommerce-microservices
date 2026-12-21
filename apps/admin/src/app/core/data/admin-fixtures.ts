import {
  AdminDashboardStats,
  AdminInventoryItem,
  AdminOrderDetail,
  AdminOrderSummary,
  StockMovement,
} from '@ec/types';
import type {
  AdminCategory,
  AdminProduct,
  PaginatedResponse,
  StockAdjustmentPayload,
} from '../services/admin-api.service';

const now = new Date();
const isoDaysAgo = (days: number, hour = 10) => {
  const value = new Date(now);
  value.setDate(value.getDate() - days);
  value.setHours(hour, 20, 0, 0);
  return value.toISOString();
};

export const ADMIN_CATEGORY_FIXTURES: AdminCategory[] = [
  { id: 1, name: 'Outerwear', slug: 'outerwear', department: 'clothes' },
  { id: 2, name: 'Knitwear', slug: 'knitwear', department: 'clothes' },
  { id: 3, name: 'Denim', slug: 'denim', department: 'clothes' },
  { id: 4, name: 'Tailoring', slug: 'tailoring', department: 'clothes' },
  { id: 5, name: 'Trousers', slug: 'trousers', department: 'clothes' },
  { id: 6, name: 'Sweatshirts', slug: 'sweatshirts', department: 'clothes' },
  { id: 7, name: 'Shirting', slug: 'shirting', department: 'clothes' },
];

let products: AdminProduct[] = [
  ['Studio Relaxed Blazer', 'studio-blazer', 118, 4, 'unisex', 26, '/collection/ctrl-blazer.webp'],
  ['Heavyweight Zip Hoodie', 'heavyweight-zip-hoodie', 72, 6, 'unisex', 38, '/collection/ctrl-hoodie.webp'],
  ['Light Merino Crew', 'merino-crew-sweater', 84, 2, 'unisex', 9, '/collection/ctrl-sweater.webp'],
  ['Relaxed Straight Jean', 'relaxed-straight-jean', 76, 3, 'unisex', 17, '/collection/ctrl-jeans.webp'],
  ['Canvas Field Jacket', 'field-jacket', 128, 1, 'men', 7, '/collection/rack-field-jacket.webp'],
  ['Minimal Leather Bomber', 'leather-bomber', 189, 1, 'men', 4, '/collection/rack-leather-bomber.webp'],
  ['Relaxed Wool Overcoat', 'wool-overcoat', 168, 1, 'unisex', 0, '/collection/rack-wool-overcoat.webp'],
  ['Airy Mohair Cardigan', 'mohair-cardigan', 96, 2, 'women', 15, '/collection/rack-mohair-cardigan.webp'],
  ['Charcoal Pleated Trouser', 'charcoal-pleated-trouser', 88, 5, 'men', 21, '/collection/rack-charcoal-trouser.webp'],
  ['Fine Corduroy Shirt', 'corduroy-studio-shirt', 74, 7, 'unisex', 12, '/collection/rack-corduroy-shirt.webp'],
].map(([title, slug, price, categoryId, audience, stock, thumbnail], index) => {
  const category = ADMIN_CATEGORY_FIXTURES.find((item) => item.id === categoryId)!;
  return {
    id: index + 1,
    title: String(title),
    slug: String(slug),
    description: `A considered ${String(title).toLowerCase()} from the current Clothes EC collection.`,
    base_price: Number(price),
    category,
    category_id: Number(categoryId),
    department: 'clothes',
    audience: String(audience),
    subcategory: category.slug,
    fabric: category.slug === 'denim' ? 'Washed cotton denim' : 'Premium cotton blend',
    is_active: index !== 8,
    is_featured: index < 4,
    thumbnail: String(thumbnail),
    total_stock: Number(stock),
    created_at: isoDaysAgo(34 - index * 2),
    variants: ['S', 'M', 'L', 'XL'].map((size, variantIndex) => ({
      id: (index + 1) * 100 + variantIndex + 1,
      sku: `CEC-${String(index + 1).padStart(3, '0')}-${size}`,
      size,
      color: 'Signature',
      color_hex: '#27313f',
      stock: Math.max(0, Math.floor(Number(stock) / 4) - variantIndex),
      is_default: variantIndex === 1,
      is_active: true,
    })),
    images: [{ image_url: String(thumbnail), alt_text: String(title), is_primary: true, sort_order: 0 }],
  } satisfies AdminProduct;
});

let orders: AdminOrderSummary[] = [
  ['CEC-10482', 'Sophea Chan', 'sophea@example.com', '012 345 678', 'Phnom Penh', 214, 'PROCESSING', 'PAID', 3, 0],
  ['CEC-10481', 'Dara Sok', 'dara@example.com', '096 220 4187', 'Siem Reap', 128, 'CONFIRMED', 'PAID', 1, 0],
  ['CEC-10480', 'Malis Keo', 'malis@example.com', '010 774 192', 'Phnom Penh', 168, 'OUT_FOR_DELIVERY', 'PAID', 2, 1],
  ['CEC-10479', 'Vannak Lim', 'vannak@example.com', '088 515 2004', 'Battambang', 76, 'DELIVERED', 'PAID', 1, 2],
  ['CEC-10478', 'Sreyneang Hem', 'sreyneang@example.com', '015 340 211', 'Kandal', 180, 'PENDING', 'PENDING', 2, 3],
  ['CEC-10477', 'Dara Sok', 'dara@example.com', '096 220 4187', 'Siem Reap', 92, 'DELIVERED', 'PAID', 1, 8],
  ['CEC-10476', 'Nita Prak', 'nita@example.com', '097 441 3302', 'Kampot', 246, 'CANCELLED', 'FAILED', 3, 9],
  ['CEC-10475', 'Sophea Chan', 'sophea@example.com', '012 345 678', 'Phnom Penh', 84, 'DELIVERED', 'PAID', 1, 14],
].map(([number, name, email, phone, city, total, status, payment, items, days], index) => ({
  id: String(10482 - index),
  order_number: String(number),
  customer_name: String(name),
  customer_email: String(email),
  customer_phone: String(phone),
  city_province: String(city),
  total_usd: Number(total),
  total_khr: Number(total) * 4100,
  status: String(status),
  payment_status: String(payment),
  shipping_method_name: city === 'Phnom Penh' ? 'Phnom Penh Express' : 'Provincial Delivery',
  items_count: Number(items),
  created_at: isoDaysAgo(Number(days), 9 + index),
}));

let inventory: AdminInventoryItem[] = products.flatMap((product) =>
  (product.variants || []).map((variant) => ({
    id: variant.id!,
    product_id: product.id,
    product_title: product.title,
    category_name: product.category?.name,
    department: product.department,
    sku: variant.sku,
    size: variant.size,
    color: variant.color,
    color_hex: variant.color_hex,
    stock: variant.stock,
    effective_price: Number(product.base_price),
    thumbnail: product.thumbnail,
    is_active: product.is_active,
    low_stock: variant.stock <= 3,
  })),
);

let movements: StockMovement[] = inventory.slice(0, 12).map((item, index) => ({
  id: index + 1,
  variant_id: item.id,
  sku: item.sku,
  product_title: item.product_title,
  quantity_change: index % 4 === 0 ? -1 : 8 + index,
  movement_type: index % 4 === 0 ? 'RESERVATION' : index % 3 === 0 ? 'ADJUSTMENT' : 'RESTOCK',
  reference_id: index % 4 === 0 ? `CEC-${10482 - index}` : `STOCK-${220 + index}`,
  balance_after: item.stock,
  notes: index % 4 === 0 ? 'Reserved by storefront order' : 'Development inventory fixture',
  created_at: isoDaysAgo(index % 6, 8 + index),
}));

function paginate<T>(items: T[], limit = 25, offset = 0): PaginatedResponse<T> {
  return { results: items.slice(offset, offset + limit), count: items.length };
}

export function fixtureOrders(params: {
  status?: string; payment_status?: string; search?: string; limit?: number; offset?: number;
} = {}): PaginatedResponse<AdminOrderSummary> {
  const query = params.search?.trim().toLowerCase();
  const filtered = orders.filter((order) => {
    const status = String(order.status).toUpperCase();
    const payment = String(order.payment_status || order.paymentStatus).toUpperCase();
    return (!params.status || params.status === 'ALL' || status === params.status.toUpperCase())
      && (!params.payment_status || params.payment_status === 'ALL' || payment === params.payment_status.toUpperCase())
      && (!query || [order.order_number, order.customer_name, order.customer_email, order.customer_phone]
        .some((value) => value?.toLowerCase().includes(query)));
  });
  return paginate(filtered, params.limit, params.offset);
}

export function fixtureDashboardStats(): AdminDashboardStats {
  return {
    total_revenue: orders.filter((order) => order.payment_status === 'PAID')
      .reduce((sum, order) => sum + Number(order.total_usd || 0), 0),
    total_orders: orders.length,
    pending_fulfillment_count: orders.filter((order) => ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status)).length,
    dispatched_count: orders.filter((order) => order.status === 'OUT_FOR_DELIVERY').length,
    recent_orders: orders.slice(0, 6).map((order) => ({ ...order })),
  };
}

export function fixtureOrderDetail(orderNumber: string): AdminOrderDetail {
  const summary = orders.find((order) => (order.order_number || order.orderNumber) === orderNumber);
  if (!summary) throw new Error(`Order ${orderNumber} was not found in development data.`);
  const createdAt = summary.created_at || isoDaysAgo(0);
  return {
    id: summary.id,
    order_number: orderNumber,
    createdAt,
    created_at: createdAt,
    customer: {
      name: summary.customer_name || 'Customer', email: summary.customer_email || '', phone: summary.customer_phone || '',
      address: 'Street 51, Sangkat Boeung Keng Kang I', cityProvince: summary.city_province || 'Phnom Penh',
      streetAddress: 'Street 51, Sangkat Boeung Keng Kang I', shippingMethod: 'phnom_penh_standard', paymentMethod: 'khqr',
    },
    customer_name: summary.customer_name,
    customer_email: summary.customer_email,
    customer_phone: summary.customer_phone,
    shipping_address: 'Street 51, Sangkat Boeung Keng Kang I',
    city_province: summary.city_province,
    items: [{
      product_title: products[Number(summary.id) % products.length]?.title || products[0].title,
      sku: products[Number(summary.id) % products.length]?.variants?.[1]?.sku || 'CEC-001-M',
      size: 'M', color: 'Signature', unit_price: Number(summary.total_usd || 0) - 3,
      quantity: 1, line_total: Number(summary.total_usd || 0) - 3,
    }] as unknown as AdminOrderDetail['items'],
    subtotal: Number(summary.total_usd || 0) - 3, shippingCost: 3, shipping_cost: 3,
    tax: 0, total: Number(summary.total_usd || 0), total_usd: Number(summary.total_usd || 0),
    totalKhr: Number(summary.total_khr || 0), total_khr: Number(summary.total_khr || 0),
    status: summary.status as AdminOrderDetail['status'], payment_status: summary.payment_status,
    status_history: [{ id: 1, to_status: summary.status, notes: 'Current development fixture status', created_at: createdAt }],
  } as AdminOrderDetail;
}

export function updateFixtureOrder(orderNumber: string, payload: { status?: string; payment_status?: string }): AdminOrderDetail {
  const index = orders.findIndex((order) => order.order_number === orderNumber);
  if (index < 0) throw new Error(`Order ${orderNumber} was not found in development data.`);
  orders[index] = { ...orders[index], ...(payload.status ? { status: payload.status } : {}), ...(payload.payment_status ? { payment_status: payload.payment_status } : {}) };
  return fixtureOrderDetail(orderNumber);
}

export function fixtureProducts(params: { search?: string; department?: string; limit?: number; offset?: number } = {}): PaginatedResponse<AdminProduct> {
  const query = params.search?.trim().toLowerCase();
  const filtered = products.filter((product) =>
    (!params.department || params.department === 'ALL' || product.department === params.department)
    && (!query || [product.title, product.slug, product.category?.name].some((value) => value?.toLowerCase().includes(query))),
  );
  return paginate(filtered.map((product) => structuredClone(product)), params.limit, params.offset);
}

export function fixtureProductDetail(id: number | string): AdminProduct {
  const product = products.find((item) => item.id === Number(id));
  if (!product) throw new Error(`Product ${id} was not found in development data.`);
  return structuredClone(product);
}

export function saveFixtureProduct(payload: Record<string, unknown>, id?: number | string): AdminProduct {
  const index = id === undefined ? -1 : products.findIndex((item) => item.id === Number(id));
  const existing = index >= 0 ? products[index] : null;
  const nextId = existing?.id || Math.max(...products.map((item) => item.id), 0) + 1;
  const categoryId = Number(payload['category_id'] || existing?.category_id || 1);
  const saved = {
    ...existing, ...payload, id: nextId, category_id: categoryId,
    category: ADMIN_CATEGORY_FIXTURES.find((item) => item.id === categoryId) || null,
    base_price: Number(payload['base_price'] ?? existing?.base_price ?? 0),
    is_active: Boolean(payload['is_active'] ?? existing?.is_active ?? true),
  } as AdminProduct;
  if (index >= 0) products[index] = saved; else products = [saved, ...products];
  return structuredClone(saved);
}

export function patchFixtureProduct(id: number | string, payload: Record<string, unknown>): AdminProduct {
  return saveFixtureProduct(payload, id);
}

export function fixtureInventory(params: { status?: string; search?: string; limit?: number; offset?: number } = {}): PaginatedResponse<AdminInventoryItem> {
  const query = params.search?.trim().toLowerCase();
  const filtered = inventory.filter((item) => {
    const matchesStatus = !params.status || params.status === 'all'
      || (params.status === 'low' && item.stock > 0 && item.stock <= 3)
      || (params.status === 'out' && item.stock === 0)
      || (params.status === 'healthy' && item.stock > 3);
    return matchesStatus && (!query || [item.sku, item.product_title, item.category_name]
      .some((value) => value?.toLowerCase().includes(query)));
  });
  return paginate(filtered.map((item) => ({ ...item })), params.limit, params.offset);
}

export function adjustFixtureStock(payload: StockAdjustmentPayload): Record<string, unknown> {
  const index = inventory.findIndex((item) => item.id === payload.variant_id);
  if (index < 0) throw new Error('The selected variant was not found in development data.');
  const stock = Math.max(0, inventory[index].stock + payload.quantity_change);
  inventory[index] = { ...inventory[index], stock, low_stock: stock <= 3 };
  movements = [{
    id: movements.length + 1, variant_id: payload.variant_id, sku: inventory[index].sku,
    product_title: inventory[index].product_title, quantity_change: payload.quantity_change,
    movement_type: payload.movement_type, balance_after: stock, notes: payload.notes || 'Manual adjustment', created_at: new Date().toISOString()
  }, ...movements];
  return { variant_id: payload.variant_id, stock };
}

export function fixtureMovements(params: { movement_type?: string; sku?: string; limit?: number; offset?: number } = {}): PaginatedResponse<StockMovement> {
  const sku = params.sku?.trim().toLowerCase();
  const filtered = movements.filter((movement) =>
    (!params.movement_type || params.movement_type === 'all' || movement.movement_type === params.movement_type)
    && (!sku || movement.sku.toLowerCase().includes(sku)),
  );
  return paginate(filtered.map((movement) => ({ ...movement })), params.limit, params.offset);
}
