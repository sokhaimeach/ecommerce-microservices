import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideBoxes,
  LucideLayoutDashboard,
  LucideShirt,
  LucideShoppingBag,
  LucideTruck,
} from '@lucide/angular';

@Component({
  selector: 'app-admin-bottom-nav',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideShoppingBag,
    LucideTruck,
    LucideShirt,
    LucideBoxes,
  ],
  template: `
    <nav
      aria-label="Admin primary navigation"
      class="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-2xl border border-neutral-200/90 bg-white/95 px-2 py-1.5 shadow-xl backdrop-blur-md"
    >
      <ul class="flex items-center gap-1 sm:gap-1.5">
        <li>
          <a
            routerLink="/"
            routerLinkActive="bg-neutral-900 text-white shadow-xs"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex items-center gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            <svg lucideLayoutDashboard class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Overview</span>
          </a>
        </li>

        <li>
          <a
            routerLink="/orders"
            routerLinkActive="bg-neutral-900 text-white shadow-xs"
            class="flex items-center gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            <svg lucideShoppingBag class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Orders</span>
          </a>
        </li>

        <li>
          <a
            routerLink="/dispatch"
            routerLinkActive="bg-neutral-900 text-white shadow-xs"
            class="flex items-center gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            <svg lucideTruck class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Dispatch</span>
          </a>
        </li>

        <li>
          <a
            routerLink="/products"
            routerLinkActive="bg-neutral-900 text-white shadow-xs"
            class="flex items-center gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            <svg lucideShirt class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Products</span>
          </a>
        </li>

        <li>
          <a
            routerLink="/inventory"
            routerLinkActive="bg-neutral-900 text-white shadow-xs"
            class="flex items-center gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            <svg lucideBoxes class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
            <span class="hidden sm:inline">Inventory</span>
          </a>
        </li>
      </ul>
    </nav>
  `,
})
export class AdminBottomNavComponent {}
