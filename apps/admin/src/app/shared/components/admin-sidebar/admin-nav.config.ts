export type AdminNavIconKey =
  | 'dashboard'
  | 'reports'
  | 'orders'
  | 'payments'
  | 'dispatch'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'movements'
  | 'customers'
  | 'users'
  | 'settings';

export interface AdminNavItem {
  readonly id: string;
  readonly label: string;
  readonly route: string;
  readonly exact?: boolean;
  readonly icon: AdminNavIconKey;
  readonly keywords: readonly string[];
  readonly showQueueBadge?: boolean;
}

export interface AdminNavGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        route: '/',
        exact: true,
        icon: 'dashboard',
        keywords: ['overview', 'kpi', 'home', 'stats', 'sales'],
      },
      {
        id: 'reports',
        label: 'Reports & Analytics',
        route: '/reports',
        icon: 'reports',
        keywords: ['analytics', 'revenue', 'csv', 'export', 'valuation', 'province'],
      },
    ],
  },
  {
    id: 'fulfillment',
    label: 'Fulfillment',
    items: [
      {
        id: 'orders',
        label: 'Orders',
        route: '/orders',
        icon: 'orders',
        keywords: ['queue', 'fulfillment', 'shipments', 'invoices', 'ord'],
        showQueueBadge: true,
      },
      {
        id: 'payments',
        label: 'Payments',
        route: '/payments',
        icon: 'payments',
        keywords: ['khqr', 'bakong', 'cod', 'reconcile', 'transactions', 'refunds'],
      },
      {
        id: 'dispatch',
        label: 'Courier Dispatch',
        route: '/dispatch',
        icon: 'dispatch',
        keywords: ['fleet', 'riders', 'delivery', 'map', 'gps', 'tracking'],
      },
    ],
  },
  {
    id: 'merchandising',
    label: 'Merchandising',
    items: [
      {
        id: 'products',
        label: 'Products',
        route: '/products',
        icon: 'products',
        keywords: ['catalog', 'sku', 'variants', 'apparel', 'pricing'],
      },
      {
        id: 'categories',
        label: 'Categories',
        route: '/categories',
        icon: 'categories',
        keywords: ['taxonomy', 'departments', 'collections'],
      },
      {
        id: 'inventory',
        label: 'Inventory',
        route: '/inventory',
        exact: true,
        icon: 'inventory',
        keywords: ['stock', 'low stock', 'restock', 'warehouse'],
      },
      {
        id: 'movements',
        label: 'Stock Movements',
        route: '/inventory/movements',
        icon: 'movements',
        keywords: ['ledger', 'audit', 'adjustments', 'restock history'],
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      {
        id: 'customers',
        label: 'Customers',
        route: '/customers',
        icon: 'customers',
        keywords: ['directory', 'buyers', 'addresses', 'profiles'],
      },
      {
        id: 'users',
        label: 'Users & Roles',
        route: '/users',
        icon: 'users',
        keywords: ['staff', 'rbac', 'permissions', 'riders', 'admins'],
      },
      {
        id: 'settings',
        label: 'Settings',
        route: '/settings',
        icon: 'settings',
        keywords: ['shipping', 'rates', 'health', 'khr', 'security', 'password'],
      },
    ],
  },
];

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap(
  (group) => group.items,
);
