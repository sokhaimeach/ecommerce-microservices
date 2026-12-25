import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { EcDrawerComponent } from '@ec/ui';
import {
  LucideArrowRightLeft,
  LucideBarChart3,
  LucideBoxes,
  LucideCreditCard,
  LucideLayoutDashboard,
  LucideSettings,
  LucideShieldCheck,
  LucideShirt,
  LucideShoppingBag,
  LucideTags,
  LucideTruck,
  LucideUsers,
} from '@lucide/angular';
import { ADMIN_NAV_GROUPS, AdminNavIconKey } from './admin-nav.config';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    EcDrawerComponent,
    LucideLayoutDashboard,
    LucideBarChart3,
    LucideShoppingBag,
    LucideCreditCard,
    LucideTruck,
    LucideShirt,
    LucideTags,
    LucideBoxes,
    LucideArrowRightLeft,
    LucideUsers,
    LucideShieldCheck,
    LucideSettings,
  ],
  template: `
    <!-- Desktop Collapsible Rail -->
    <aside
      id="admin-sidebar"
      [class]="desktopSidebarClasses()"
      aria-label="Admin navigation"
    >
      <div
        class="flex h-14 shrink-0 items-center border-b border-white/10 px-4"
        [class.justify-center]="collapsed()"
      >
        <a
          routerLink="/"
          (click)="navigate.emit()"
          aria-label="CLOTHES Operations Home"
          class="flex min-w-0 items-center text-white"
        >
          @if (collapsed()) {
            <span
              class="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#FAF8F5] p-1"
            >
              <img
                src="/brand/logo-mark.svg"
                alt="CLOTHES"
                width="22"
                height="22"
                class="h-full w-full"
              />
            </span>
          } @else {
            <img
              src="/brand/logo-admin-lockup.svg"
              alt="CLOTHES Operations"
              width="192"
              height="32"
              class="h-7 w-auto"
            />
          }
        </a>
      </div>

      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 py-4">
        <nav aria-label="Primary admin navigation" class="space-y-5">
          @for (group of navGroups; track group.id) {
            <section>
              @if (!collapsed()) {
                <p
                  class="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400"
                >
                  {{ group.label }}
                </p>
              } @else if (!$first) {
                <div class="mx-2 mb-2.5 border-t border-white/10"></div>
              }
              <div class="space-y-0.5">
                @for (item of group.items; track item.id) {
                  <a
                    [routerLink]="item.route"
                    routerLinkActive="sidebar-link-active"
                    [routerLinkActiveOptions]="{ exact: !!item.exact }"
                    ariaCurrentWhenActive="page"
                    (click)="navigate.emit()"
                    class="sidebar-link"
                    [class.justify-center]="collapsed()"
                    [attr.title]="collapsed() ? item.label : null"
                    [attr.aria-label]="collapsed() ? item.label : null"
                  >
                    <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: item.icon }" />
                    @if (!collapsed()) {
                      <span class="truncate">{{ item.label }}</span>
                      @if (item.showQueueBadge && pendingOrderCount() > 0) {
                        <span
                          class="ec-tabular-nums ml-auto inline-flex min-w-5 items-center justify-center rounded bg-[var(--ec-accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white"
                          [attr.aria-label]="pendingOrderCount() + ' orders awaiting fulfillment'"
                        >
                          {{ pendingOrderCount() }}
                        </span>
                      }
                    }
                  </a>
                }
              </div>
            </section>
          }
        </nav>

        <div class="mt-auto pt-4">
          <button
            type="button"
            (click)="collapseToggle.emit()"
            class="sidebar-link w-full"
            [class.justify-center]="collapsed()"
            [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            [attr.aria-expanded]="!collapsed()"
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

    <!-- Mobile Off-Canvas Drawer (< 1024px) -->
    <ec-drawer
      [open]="mobileOpen()"
      side="left"
      title="CLOTHES Operations"
      (closed)="closeMobile.emit()"
    >
      <nav aria-label="Mobile admin navigation" class="space-y-5">
        @for (group of navGroups; track group.id) {
          <section>
            <p
              class="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ec-text-muted)]"
            >
              {{ group.label }}
            </p>
            <div class="space-y-0.5">
              @for (item of group.items; track item.id) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-[var(--ec-accent-soft)] text-[var(--ec-accent-primary)] font-semibold"
                  [routerLinkActiveOptions]="{ exact: !!item.exact }"
                  ariaCurrentWhenActive="page"
                  (click)="navigate.emit()"
                  class="flex min-h-11 items-center gap-3 rounded-[var(--ec-radius-sm)] px-3 py-2 text-sm text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
                >
                  <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: item.icon }" />
                  <span class="truncate">{{ item.label }}</span>
                  @if (item.showQueueBadge && pendingOrderCount() > 0) {
                    <span
                      class="ec-tabular-nums ml-auto inline-flex min-w-5 items-center justify-center rounded bg-[var(--ec-accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ec-accent-ink)]"
                    >
                      {{ pendingOrderCount() }}
                    </span>
                  }
                </a>
              }
            </div>
          </section>
        }
      </nav>
    </ec-drawer>

    <ng-template #navIcon let-icon>
      @switch (icon) {
        @case ('dashboard') {
          <svg lucideLayoutDashboard class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('reports') {
          <svg lucideBarChart3 class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('orders') {
          <svg lucideShoppingBag class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('payments') {
          <svg lucideCreditCard class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('dispatch') {
          <svg lucideTruck class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('products') {
          <svg lucideShirt class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('categories') {
          <svg lucideTags class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('inventory') {
          <svg lucideBoxes class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('movements') {
          <svg lucideArrowRightLeft class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('customers') {
          <svg lucideUsers class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('users') {
          <svg lucideShieldCheck class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
        @case ('settings') {
          <svg lucideSettings class="size-[18px] shrink-0" aria-hidden="true"></svg>
        }
      }
    </ng-template>
  `,
})
export class AdminSidebarComponent {
  readonly collapsed = input(false);
  readonly mobileOpen = input(false);
  readonly pendingOrderCount = input(0);

  readonly navigate = output<void>();
  readonly closeMobile = output<void>();
  readonly collapseToggle = output<void>();

  protected readonly navGroups = ADMIN_NAV_GROUPS;

  protected desktopSidebarClasses(): string {
    const desktopWidth = this.collapsed() ? 'lg:w-[68px]' : 'lg:w-64';
    return `fixed inset-y-0 left-0 z-40 hidden lg:flex ${desktopWidth} flex-col border-r border-white/10 bg-[#161615] text-stone-300 transition-[width] duration-200 ease-out`;
  }

  protected iconKey(icon: AdminNavIconKey): AdminNavIconKey {
    return icon;
  }
}
