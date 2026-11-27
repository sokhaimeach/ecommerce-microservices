import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CartDrawerComponent } from './shared/components/cart-drawer/cart-drawer';
import { FooterComponent } from './shared/components/footer/footer';
import { HeaderComponent } from './shared/components/header/header';
import { ToastComponent } from './shared/components/toast/toast';
import { WishlistDrawerComponent } from './shared/components/wishlist-drawer/wishlist-drawer';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    HeaderComponent,
    FooterComponent,
    CartDrawerComponent,
    WishlistDrawerComponent,
    ToastComponent,
  ],
  template: `
    <div class="min-h-screen flex flex-col bg-backdrop text-ink">
      <a
        href="#main-content"
        (click)="focusMain($event)"
        class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-ink focus:text-paper focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <app-header />

      <main id="main-content" tabindex="-1" class="flex-1 focus:outline-none">
        <router-outlet />
      </main>

      <app-footer />
      <app-cart-drawer />
      <app-wishlist-drawer />
      <app-toast />
    </div>
  `,
})
export class App {
  protected focusMain(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus();
    main?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
