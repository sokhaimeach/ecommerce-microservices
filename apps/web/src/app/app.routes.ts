import { Routes } from '@angular/router';
import { customerAuthGuard, guestOnlyGuard, riderAuthGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'Clothes™ — Minimalism in Everyday Wear',
    loadComponent: () =>
      import('./features/home/home-page').then((m) => m.HomePageComponent),
  },
  {
    path: 'catalog',
    title: 'Store Catalog | CLOTHES',
    loadComponent: () =>
      import('./features/catalog/catalog-page').then((m) => m.CatalogPageComponent),
  },
  {
    path: 'categories/:slug',
    title: 'Category Collection | CLOTHES',
    loadComponent: () =>
      import('./features/category/category-page').then((m) => m.CategoryPageComponent),
  },
  {
    path: 'search',
    title: 'Search Catalog | CLOTHES',
    loadComponent: () =>
      import('./features/search/search-page').then((m) => m.SearchPageComponent),
  },
  {
    path: 'products/:id',
    title: 'Product Details | Clothes™',
    loadComponent: () =>
      import('./features/product-detail/product-detail-page').then(
        (m) => m.ProductDetailPageComponent,
      ),
  },
  {
    path: 'cart',
    title: 'Shopping Bag | Clothes™',
    loadComponent: () =>
      import('./features/cart/cart-page').then((m) => m.CartPageComponent),
  },
  {
    path: 'wishlist',
    title: 'Curated Wishlist | Clothes™',
    loadComponent: () =>
      import('./features/wishlist/wishlist-page').then((m) => m.WishlistPageComponent),
  },
  {
    path: 'checkout',
    title: 'Express Checkout | Clothes™',
    loadComponent: () =>
      import('./features/checkout/checkout-page').then((m) => m.CheckoutPageComponent),
  },
  {
    path: 'invoice/:orderId',
    title: 'Tax Invoice & Receipt | Clothes™',
    loadComponent: () =>
      import('./features/invoice/invoice-page').then((m) => m.InvoicePageComponent),
  },
  {
    path: 'login',
    title: 'Member Sign In | CLOTHES',
    canActivate: [guestOnlyGuard],
    loadComponent: () =>
      import('./features/login/login-page').then((m) => m.LoginPageComponent),
  },
  {
    path: 'auth/callback/google',
    title: 'Google Verification | CLOTHES',
    loadComponent: () =>
      import('./features/google-callback/google-callback-page').then(
        (m) => m.GoogleCallbackPageComponent,
      ),
  },
  {
    path: 'profile',
    title: 'Member Profile | CLOTHES',
    canActivate: [customerAuthGuard],
    loadComponent: () =>
      import('./features/profile/profile-page').then((m) => m.ProfilePageComponent),
  },
  {
    path: 'tracking',
    title: 'Track Your Parcel | Clothes™',
    loadComponent: () =>
      import('./features/tracking/tracking-search-page').then(
        (m) => m.TrackingSearchPageComponent,
      ),
  },
  {
    path: 'tracking/:trackingNumber',
    title: 'Live Shipment Tracking | Clothes™',
    loadComponent: () =>
      import('./features/tracking/tracking-detail-page').then(
        (m) => m.TrackingDetailPageComponent,
      ),
  },
  {
    path: 'rider/:trackingNumber',
    title: 'Rider Dispatch Telemetry | CLOTHES',
    canActivate: [riderAuthGuard],
    loadComponent: () =>
      import('./features/rider/rider-tracking-page').then(
        (m) => m.RiderTrackingPageComponent,
      ),
  },
  {
    path: '**',
    title: 'Page Not Found | Clothes™',
    loadComponent: () =>
      import('./features/not-found/not-found-page').then((m) => m.NotFoundPageComponent),
  },
];
