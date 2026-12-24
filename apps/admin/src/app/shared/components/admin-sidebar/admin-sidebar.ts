import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideArrowRightLeft,
  LucideBoxes,
  LucideLayoutDashboard,
  LucideShirt,
  LucideShoppingBag,
  LucideTags,
  LucideTruck,
  LucideUsers,
} from '@lucide/angular';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideShoppingBag,
    LucideTruck,
    LucideShirt,
    LucideBoxes,
    LucideArrowRightLeft,
    LucideTags,
    LucideUsers,
  ],
  template: `
    <aside id="admin-sidebar" [class]="sidebarClasses()" aria-label="Admin navigation">
      <div
        class="flex h-16 items-center border-b border-white/10 px-4"
        [class.justify-center]="collapsed()"
      >
        <a
          routerLink="/"
          (click)="navigate.emit()"
          aria-label="CLOTHES Operations — Home"
          class="flex min-w-0 items-center text-white"
        >
          @if (collapsed()) {
            <span
              class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FAF8F5] p-1.5 shadow-sm"
            >
              <img
                src="/brand/logo-mark.svg"
                alt="CLOTHES"
                width="24"
                height="24"
                class="h-full w-full"
              />
            </span>
          } @else {
            <img
              src="/brand/logo-admin-lockup.svg"
              alt="CLOTHES Operations"
              width="192"
              height="32"
              class="h-8 w-auto"
            />
          }
        </a>

        <button
          type="button"
          (click)="closeMobile.emit()"
          class="ml-auto inline-flex size-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close admin navigation"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="size-5"
            aria-hidden="true"
          >
            <path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-5">
        <nav aria-label="Primary admin navigation" class="space-y-6">
          <section>
            @if (!collapsed()) {
              <p class="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Overview
              </p>
            }
            <a
              routerLink="/"
              routerLinkActive="sidebar-link-active"
              [routerLinkActiveOptions]="{ exact: true }"
              ariaCurrentWhenActive="page"
              (click)="navigate.emit()"
              class="sidebar-link"
              [attr.title]="collapsed() ? 'Dashboard' : null"
            >
              <svg lucideLayoutDashboard class="size-[18px] shrink-0" aria-hidden="true"></svg>
              @if (!collapsed()) {
                <span>Dashboard</span>
              }
            </a>
          </section>

          <section>
            @if (!collapsed()) {
              <p class="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Commerce
              </p>
            } @else {
              <div class="mx-3 mb-3 border-t border-white/10"></div>
            }
            <div class="space-y-1">
              <a
                routerLink="/orders"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Orders' : null"
              >
                <svg lucideShoppingBag class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Orders</span>
                }
              </a>
              <a
                routerLink="/dispatch"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Dispatch' : null"
              >
                <svg lucideTruck class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Dispatch</span>
                }
              </a>
              <a
                routerLink="/customers"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Customers' : null"
              >
                <svg lucideUsers class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Customers</span>
                }
              </a>
            </div>
          </section>

          <section>
            @if (!collapsed()) {
              <p class="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Catalog
              </p>
            } @else {
              <div class="mx-3 mb-3 border-t border-white/10"></div>
            }
            <div class="space-y-1">
              <a
                routerLink="/products"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Products' : null"
              >
                <svg lucideShirt class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Products</span>
                }
              </a>
              <a
                routerLink="/inventory"
                routerLinkActive="sidebar-link-active"
                [routerLinkActiveOptions]="{ exact: true }"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Inventory' : null"
              >
                <svg lucideBoxes class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Inventory</span>
                }
              </a>
              <a
                routerLink="/categories"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Categories' : null"
              >
                <svg lucideTags class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Categories</span>
                }
              </a>
              <a
                routerLink="/inventory/movements"
                routerLinkActive="sidebar-link-active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
                class="sidebar-link"
                [attr.title]="collapsed() ? 'Stock movements' : null"
              >
                <svg lucideArrowRightLeft class="size-[18px] shrink-0" aria-hidden="true"></svg>
                @if (!collapsed()) {
                  <span>Stock movements</span>
                }
              </a>
            </div>
          </section>
        </nav>

        <div class="mt-auto pt-6">
          <button
            type="button"
            (click)="collapseToggle.emit()"
            class="sidebar-link hidden w-full lg:flex"
            [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            [attr.title]="collapsed() ? 'Expand sidebar' : null"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              [class]="
                'size-[18px] shrink-0 transition-transform ' + (collapsed() ? 'rotate-180' : '')
              "
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
            @if (!collapsed()) {
              <span>Collapse sidebar</span>
            }
          </button>
        </div>
      </div>
    </aside>
  `,
})
export class AdminSidebarComponent {
  readonly collapsed = input(false);
  readonly mobileOpen = input(false);
  readonly navigate = output<void>();
  readonly closeMobile = output<void>();
  readonly collapseToggle = output<void>();

  protected sidebarClasses(): string {
    const mobilePosition = this.mobileOpen()
      ? 'translate-x-0'
      : '-translate-x-full lg:translate-x-0';
    const desktopWidth = this.collapsed() ? 'lg:w-20' : 'lg:w-64';
    return `fixed inset-y-0 left-0 z-50 flex w-64 ${desktopWidth} ${mobilePosition} flex-col bg-slate-950 text-slate-300 shadow-2xl transition-[width,transform] duration-200 ease-out`;
  }
}
