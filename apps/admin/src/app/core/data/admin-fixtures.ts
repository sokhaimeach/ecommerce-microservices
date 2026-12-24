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
  orderNumber: String(number),
  customerName: String(name),
  customerEmail: String(email),
  customerPhone: String(phone),
  cityProvince: String(city),
  totalUsd: Number(total),
  totalKhr: Number(total) * 4100,
  status: String(status),
  paymentStatus: String(payment),
  shippingMethodName: city === 'Phnom Penh' ? 'Phnom Penh Express' : 'Provincial Delivery',
  itemsCount: Number(items),
  createdAt: isoDaysAgo(Number(days), 9 + index),
}));

let inventory: AdminInventoryItem[] = products.flatMap((product) =>
  (product.variants || []).map((variant) => ({
    id: variant.id!,
    productId: product.id,
    productTitle: product.title,
    categoryName: product.category?.name || '',
    department: product.department,
    sku: variant.sku,
    size: variant.size || '',
    color: variant.color || '',
    colorHex: variant.color_hex || '',
    stock: variant.stock,
    effectivePrice: Number(product.base_price),
    thumbnail: product.thumbnail || '',
    isActive: product.is_active,
    lowStock: variant.stock <= 3,
  })),
);

let movements: StockMovement[] = inventory.slice(0, 12).map((item, index) => ({
  id: index + 1,
  variantId: item.id,
  sku: item.sku,
  productTitle: item.productTitle,
  quantityChange: index % 4 === 0 ? -1 : 8 + index,
  movementType: index % 4 === 0 ? 'RESERVATION' : index % 3 === 0 ? 'ADJUSTMENT' : 'RESTOCK',
  referenceId: index % 4 === 0 ? `CEC-${10482 - index}` : `STOCK-${220 + index}`,
  balanceAfter: item.stock,
  notes: index % 4 === 0 ? 'Reserved by storefront order' : 'Development inventory fixture',
  createdAt: isoDaysAgo(index % 6, 8 + index),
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
    const payment = String(order.paymentStatus).toUpperCase();
    return (!params.status || params.status === 'ALL' || status === params.status.toUpperCase())
      && (!params.payment_status || params.payment_status === 'ALL' || payment === params.payment_status.toUpperCase())
      && (!query || [order.orderNumber, order.customerName, order.customerEmail, order.customerPhone]
        .some((value) => value?.toLowerCase().includes(query)));
  });
  return paginate(filtered, params.limit, params.offset);
}

export function fixtureDashboardStats(): AdminDashboardStats {
  return {
    totalRevenue: orders.filter((order) => order.paymentStatus === 'PAID')
      .reduce((sum, order) => sum + Number(order.totalUsd || 0), 0),
    totalOrders: orders.length,
    pendingFulfillmentCount: orders.filter((order) => ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status)).length,
    dispatchedCount: orders.filter((order) => order.status === 'OUT_FOR_DELIVERY').length,
    recentOrders: orders.slice(0, 6).map((order) => ({ ...order })),
  };
}

export function fixtureOrderDetail(orderNumber: string): AdminOrderDetail {
  const summary = orders.find((order) => order.orderNumber === orderNumber);
  if (!summary) throw new Error(`Order ${orderNumber} was not found in development data.`);
  const createdAt = summary.createdAt || isoDaysAgo(0);
  const subtotalUsd = Math.max(0, Number(summary.totalUsd || 0) - 3);
  return {
    id: summary.id,
    orderNumber,
    createdAt,
    updatedAt: createdAt,
    customer: {
      name: summary.customerName || 'Customer',
      email: summary.customerEmail || '',
      phone: summary.customerPhone || '',
      address: 'Street 51, Sangkat Boeung Keng Kang I',
      cityProvince: summary.cityProvince || 'Phnom Penh',
      streetAddress: 'Street 51, Sangkat Boeung Keng Kang I',
      shippingMethod: 'phnom_penh_standard',
      paymentMethod: 'khqr',
    },
    customerName: summary.customerName,
    customerEmail: summary.customerEmail,
    customerPhone: summary.customerPhone,
    shippingAddress: 'Street 51, Sangkat Boeung Keng Kang I',
    cityProvince: summary.cityProvince,
    items: [
      {
        productId: products[Number(summary.id) % products.length]?.id || 1,
        title: products[Number(summary.id) % products.length]?.title || products[0].title,
        sku: products[Number(summary.id) % products.length]?.variants?.[1]?.sku || 'CEC-001-M',
        selectedSize: 'M',
        selectedColor: 'Signature',
        price: subtotalUsd,
        thumbnail: products[Number(summary.id) % products.length]?.thumbnail || '',
        quantity: 1,
      },
    ],
    subtotal: subtotalUsd,
    subtotalUsd,
    shippingCost: 3,
    shippingFeeUsd: 3,
    tax: 0,
    total: Number(summary.totalUsd || 0),
    totalUsd: Number(summary.totalUsd || 0),
    totalKhr: Number(summary.totalKhr || 0),
    status: summary.status as AdminOrderDetail['status'],
    paymentStatus: summary.paymentStatus,
    statusHistory: [
      {
        id: 1,
        fromStatus: 'PENDING',
        toStatus: summary.status,
        changedByUserId: null,
        notes: 'Current development fixture status',
        createdAt,
      },
    ],
  };
}

export function updateFixtureOrder(orderNumber: string, payload: { status?: string; payment_status?: string }): AdminOrderDetail {
  const index = orders.findIndex((order) => order.orderNumber === orderNumber);
  if (index < 0) throw new Error(`Order ${orderNumber} was not found in development data.`);
  orders[index] = {
    ...orders[index],
    ...(payload.status ? { status: payload.status } : {}),
    ...(payload.payment_status ? { paymentStatus: payload.payment_status } : {}),
  };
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
    return matchesStatus && (!query || [item.sku, item.productTitle, item.categoryName]
      .some((value) => value?.toLowerCase().includes(query)));
  });
  return paginate(filtered.map((item) => ({ ...item })), params.limit, params.offset);
}

export function adjustFixtureStock(payload: StockAdjustmentPayload): Record<string, unknown> {
  const index = inventory.findIndex((item) => item.id === payload.variant_id);
  if (index < 0) throw new Error('The selected variant was not found in development data.');
  const stock = Math.max(0, inventory[index].stock + payload.quantity_change);
  inventory[index] = { ...inventory[index], stock, lowStock: stock <= 3 };
  movements = [
    {
      id: movements.length + 1,
      variantId: payload.variant_id,
      sku: inventory[index].sku,
      productTitle: inventory[index].productTitle,
      quantityChange: payload.quantity_change,
      movementType: payload.movement_type,
      referenceId: `ADJ-${movements.length + 1}`,
      balanceAfter: stock,
      notes: payload.notes || 'Manual adjustment',
      createdAt: new Date().toISOString(),
    },
    ...movements,
  ];
  return { variant_id: payload.variant_id, stock };
}

export function fixtureMovements(params: { movement_type?: string; sku?: string; limit?: number; offset?: number } = {}): PaginatedResponse<StockMovement> {
  const sku = params.sku?.trim().toLowerCase();
  const filtered = movements.filter((movement) =>
    (!params.movement_type || params.movement_type === 'all' || movement.movementType === params.movement_type)
    && (!sku || movement.sku.toLowerCase().includes(sku)),
  );
  return paginate(filtered.map((movement) => ({ ...movement })), params.limit, params.offset);
}
