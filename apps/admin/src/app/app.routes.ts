import { Routes } from '@angular/router';
import { adminGuard, guestAdminGuard } from './core/guards/admin-auth.guard';
import { AdminShellComponent } from './shared/components/admin-shell/admin-shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestAdminGuard],
    title: 'Admin Sign In | CLOTHES Operations',
    loadComponent: () =>
      import('./features/login/admin-login-page').then((m) => m.AdminLoginPageComponent),
  },
  {
    path: '',
    component: AdminShellComponent,
    canActivate: [adminGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Dashboard Overview | CLOTHES Operations',
        data: { breadcrumbs: ['Overview', 'Dashboard'] },
        loadComponent: () =>
          import('./features/dashboard/dashboard-page').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'reports',
        title: 'Reports & Analytics | CLOTHES Operations',
        data: {
          breadcrumbs: ['Overview', 'Reports & Analytics'],
          moduleTitle: 'Reports & Analytics',
          moduleDescription:
            'Revenue trajectories, Cambodia geographic demand breakdowns, inventory valuation, and CSV exports are scheduled in TASK-037.',
        },
        loadComponent: () =>
          import('./shared/components/admin-module-placeholder/admin-module-placeholder').then(
            (m) => m.AdminModulePlaceholderPageComponent,
          ),
      },
      {
        path: 'orders',
        title: 'Orders Queue | CLOTHES Operations',
        data: { breadcrumbs: ['Fulfillment', 'Orders'] },
        loadComponent: () =>
          import('./features/orders/orders-page').then((m) => m.OrdersPageComponent),
      },
      {
        path: 'orders/:orderNumber',
        title: 'Order Detail | CLOTHES Operations',
        data: { breadcrumbs: ['Fulfillment', 'Orders', 'Order detail'] },
        loadComponent: () =>
          import('./features/orders/order-detail-page').then((m) => m.OrderDetailPageComponent),
      },
      {
        path: 'payments',
        title: 'Payments & Reconciliation | CLOTHES Operations',
        data: {
          breadcrumbs: ['Fulfillment', 'Payments'],
          moduleTitle: 'Payments & Reconciliation',
          moduleDescription:
            'Bakong KHQR transaction ledger, verification triggers, and COD cash reconciliation are scheduled in TASK-035.',
        },
        loadComponent: () =>
          import('./shared/components/admin-module-placeholder/admin-module-placeholder').then(
            (m) => m.AdminModulePlaceholderPageComponent,
          ),
      },
      {
        path: 'dispatch',
        title: 'Courier Dispatch | CLOTHES Operations',
        data: { breadcrumbs: ['Fulfillment', 'Courier Dispatch'] },
        loadComponent: () =>
          import('./features/dispatch/dispatch-page').then((m) => m.DispatchPageComponent),
      },
      {
        path: 'products',
        title: 'Products | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Products'] },
        loadComponent: () =>
          import('./features/products/products-page').then((m) => m.ProductsPageComponent),
      },
      {
        path: 'products/new',
        title: 'New Product | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Products', 'New product'] },
        loadComponent: () =>
          import('./features/products/product-new-page').then((m) => m.ProductNewPageComponent),
      },
      {
        path: 'products/:id/edit',
        title: 'Edit Product | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Products', 'Edit product'] },
        loadComponent: () =>
          import('./features/products/product-edit-page').then((m) => m.ProductEditPageComponent),
      },
      {
        path: 'categories',
        title: 'Categories | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Categories'] },
        loadComponent: () =>
          import('./features/categories/categories-page').then((m) => m.CategoriesPageComponent),
      },
      {
        path: 'inventory',
        title: 'Inventory | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Inventory'] },
        loadComponent: () =>
          import('./features/inventory/inventory-page').then((m) => m.InventoryPageComponent),
      },
      {
        path: 'inventory/movements',
        title: 'Stock Movements | CLOTHES Operations',
        data: { breadcrumbs: ['Merchandising', 'Inventory', 'Stock movements'] },
        loadComponent: () =>
          import('./features/inventory/movements-page').then((m) => m.MovementsPageComponent),
      },
      {
        path: 'customers',
        title: 'Customers | CLOTHES Operations',
        data: { breadcrumbs: ['Administration', 'Customers'] },
        loadComponent: () =>
          import('./features/customers/customers-page').then((m) => m.CustomersPageComponent),
      },
      {
        path: 'users',
        title: 'Users & Roles | CLOTHES Operations',
        data: {
          breadcrumbs: ['Administration', 'Users & Roles'],
          moduleTitle: 'Users & Roles',
          moduleDescription:
            'Staff, rider, and administrator role management with Redis session revocation is scheduled in TASK-037.',
        },
        loadComponent: () =>
          import('./shared/components/admin-module-placeholder/admin-module-placeholder').then(
            (m) => m.AdminModulePlaceholderPageComponent,
          ),
      },
      {
        path: 'settings',
        title: 'Settings | CLOTHES Operations',
        data: {
          breadcrumbs: ['Administration', 'Settings'],
          moduleTitle: 'Settings',
          moduleDescription:
            'Cambodia shipping tiers, store rules, microservice health diagnostics, and staff security settings are scheduled in TASK-037.',
        },
        loadComponent: () =>
          import('./shared/components/admin-module-placeholder/admin-module-placeholder').then(
            (m) => m.AdminModulePlaceholderPageComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
