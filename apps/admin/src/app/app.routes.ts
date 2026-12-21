import { Routes } from '@angular/router';
import { adminGuard, guestAdminGuard } from './core/guards/admin-auth.guard';
import { AdminShellComponent } from './shared/components/admin-shell/admin-shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestAdminGuard],
    title: 'Admin Sign In | Clothes EC',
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
        title: 'Operations Control Center | Clothes EC Admin',
        data: { breadcrumbs: ['Dashboard'] },
        loadComponent: () =>
          import('./features/dashboard/dashboard-page').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'orders',
        title: 'Orders Queue | Clothes EC Admin',
        data: { breadcrumbs: ['Commerce', 'Orders'] },
        loadComponent: () =>
          import('./features/orders/orders-page').then((m) => m.OrdersPageComponent),
      },
      {
        path: 'orders/:orderNumber',
        title: 'Order Detail | Clothes EC Admin',
        data: { breadcrumbs: ['Commerce', 'Orders', 'Order detail'] },
        loadComponent: () =>
          import('./features/orders/order-detail-page').then((m) => m.OrderDetailPageComponent),
      },
      {
        path: 'products',
        title: 'Product Catalog | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Products'] },
        loadComponent: () =>
          import('./features/products/products-page').then((m) => m.ProductsPageComponent),
      },
      {
        path: 'categories',
        title: 'Category Management | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Categories'] },
        loadComponent: () =>
          import('./features/categories/categories-page').then((m) => m.CategoriesPageComponent),
      },
      {
        path: 'products/new',
        title: 'New Product | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Products', 'New product'] },
        loadComponent: () =>
          import('./features/products/product-new-page').then((m) => m.ProductNewPageComponent),
      },
      {
        path: 'products/:id/edit',
        title: 'Edit Product | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Products', 'Edit product'] },
        loadComponent: () =>
          import('./features/products/product-edit-page').then((m) => m.ProductEditPageComponent),
      },
      {
        path: 'inventory',
        title: 'Inventory Stock Matrix | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Inventory'] },
        loadComponent: () =>
          import('./features/inventory/inventory-page').then((m) => m.InventoryPageComponent),
      },
      {
        path: 'inventory/movements',
        title: 'Stock Movements Ledger | Clothes EC Admin',
        data: { breadcrumbs: ['Catalog', 'Inventory', 'Stock movements'] },
        loadComponent: () =>
          import('./features/inventory/movements-page').then((m) => m.MovementsPageComponent),
      },
      {
        path: 'dispatch',
        title: 'Live Fleet Dispatch | Clothes EC Admin',
        data: { breadcrumbs: ['Commerce', 'Dispatch'] },
        loadComponent: () =>
          import('./features/dispatch/dispatch-page').then((m) => m.DispatchPageComponent),
      },
      {
        path: 'customers',
        title: 'Customer Management | Clothes EC Admin',
        data: { breadcrumbs: ['Commerce', 'Customers'] },
        loadComponent: () =>
          import('./features/customers/customers-page').then((m) => m.CustomersPageComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
