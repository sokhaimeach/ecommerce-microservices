import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcDrawerComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  resolveStatusBadge,
} from '@ec/ui';
import {
  LucideMail,
  LucideMapPin,
  LucideMessageCircle,
  LucidePhone,
  LucideShoppingBag,
} from '@lucide/angular';
import { AdminApiService, AdminCustomerRecord } from '../../core/services/admin-api.service';

function extractError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
      if (typeof rec['message'] === 'string' && rec['message']) return rec['message'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-customer-detail-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDrawerComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideMail,
    LucideMapPin,
    LucideMessageCircle,
    LucidePhone,
    LucideShoppingBag,
  ],
  template: `
    <ec-drawer
      [open]="customer() !== null"
      side="right"
      [title]="customer()?.fullName || 'Customer profile'"
      (closed)="closed.emit()"
    >
      @if (customer(); as c) {
        <div class="space-y-5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <ec-badge [tone]="c.isActive ? 'success' : 'danger'" size="sm">
                {{ c.isActive ? 'Active' : 'Inactive' }}
              </ec-badge>
              @if (c.username) {
                <span class="font-mono text-[11px] text-[var(--ec-text-muted)]">
                  &#64;{{ c.username }}
                </span>
              }
            </div>
            @if (c.dateJoined) {
              <span class="text-[11px] text-[var(--ec-text-secondary)]">
                Joined {{ c.dateJoined | date: 'mediumDate' }}
              </span>
            }
          </div>

          <section
            aria-label="Contact details"
            class="space-y-2.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4"
          >
            <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Contact &amp; Messaging
            </p>
            <div class="flex items-center gap-2 text-[var(--ec-text-primary)]">
              <svg lucideMail class="size-3.5 shrink-0 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span class="break-all font-medium">{{ c.email || 'No email recorded' }}</span>
            </div>
            <div class="flex items-center gap-2 text-[var(--ec-text-secondary)]">
              <svg lucidePhone class="size-3.5 shrink-0 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span class="ec-tabular-nums">{{ c.phone || 'No phone recorded' }}</span>
            </div>
            <div class="flex items-center gap-2 text-[var(--ec-text-secondary)]">
              <svg lucideMessageCircle class="size-3.5 shrink-0 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span>
                Telegram:
                <strong class="text-[var(--ec-text-primary)]">
                  {{ c.telegram || 'Not provided' }}
                </strong>
              </span>
            </div>
          </section>

          <section aria-label="Saved Cambodia addresses" class="space-y-2.5">
            <div class="flex items-center justify-between">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
                Saved Cambodia Addresses ({{ c.addresses.length }})
              </p>
            </div>

            @if (c.addresses.length === 0) {
              <p
                class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3 text-[11px] text-[var(--ec-text-secondary)]"
              >
                No saved delivery addresses yet.
              </p>
            } @else {
              <div class="space-y-2">
                @for (addr of c.addresses; track addr.id ?? $index) {
                  <article
                    class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-3"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-semibold text-[var(--ec-text-primary)]">
                        {{ addr.fullName || c.fullName }}
                      </span>
                      @if (addr.isDefault) {
                        <ec-badge tone="info" size="sm">Default</ec-badge>
                      }
                    </div>
                    <p class="mt-1 flex items-start gap-1.5 text-[11px] text-[var(--ec-text-secondary)]">
                      <svg
                        lucideMapPin
                        class="mt-0.5 size-3.5 shrink-0 text-[var(--ec-text-muted)]"
                        aria-hidden="true"
                      ></svg>
                      <span>
                        {{ addr.streetAddress }}
                        @if (addr.sangkatCommune) {
                          , {{ addr.sangkatCommune }}
                        }
                        @if (addr.khanDistrict) {
                          , {{ addr.khanDistrict }}
                        }
                        @if (addr.cityProvince) {
                          , {{ addr.cityProvince }}
                        }
                      </span>
                    </p>
                    @if (addr.landmark) {
                      <p class="mt-1 text-[11px] text-[var(--ec-text-muted)]">
                        Landmark: {{ addr.landmark }}
                      </p>
                    }
                    @if (addr.phone) {
                      <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
                        {{ addr.phone }}
                      </p>
                    }
                  </article>
                }
              </div>
            }
          </section>

          <section
            aria-label="Customer order history"
            class="space-y-3 border-t border-[var(--ec-border-subtle)] pt-4"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
                Order History ({{ orders().length }})
              </p>
              @if (!ordersLoading() && !ordersError() && orders().length > 0) {
                <ec-money [amountUsd]="lifetimeSpentUsd()" [showKhr]="false" size="sm" />
              }
            </div>

            @if (ordersLoading()) {
              <div class="space-y-2" aria-busy="true">
                <ec-skeleton variant="rect" width="100%" height="3.75rem" />
                <ec-skeleton variant="rect" width="100%" height="3.75rem" />
              </div>
            } @else if (ordersError(); as err) {
              <ec-alert tone="danger" title="Could not load order history">
                <p>{{ err }}</p>
                <ec-button ecAlertAction variant="outline" size="sm" (pressed)="reloadOrders()">
                  Retry
                </ec-button>
              </ec-alert>
            } @else if (orders().length === 0) {
              <ec-empty-state
                title="No orders placed yet"
                description="Orders associated with this customer email or phone will appear here."
              >
                <svg ecEmptyIcon lucideShoppingBag class="size-6" aria-hidden="true"></svg>
              </ec-empty-state>
            } @else {
              <div class="space-y-2">
                @for (order of orders(); track order.orderNumber || order.id) {
                  @let badge = statusBadge(order.status);
                  <a
                    [routerLink]="['/orders', order.orderNumber]"
                    (click)="closed.emit()"
                    class="block rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3 transition hover:border-[var(--ec-border-strong)]"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <span class="ec-tabular-nums font-semibold text-[var(--ec-accent-primary)]">
                        {{ order.orderNumber }}
                      </span>
                      <ec-badge [tone]="badge.tone" size="sm">{{ badge.label }}</ec-badge>
                    </div>
                    <div class="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ec-text-secondary)]">
                      <span>{{ order.createdAt | date: 'mediumDate' }} · {{ order.cityProvince }}</span>
                      <ec-money [amountUsd]="order.totalUsd" [showKhr]="false" size="sm" />
                    </div>
                  </a>
                }
              </div>
            }
          </section>
        </div>
      }
    </ec-drawer>
  `,
})
export class CustomerDetailDrawerComponent {
  private readonly api = inject(AdminApiService);

  readonly customer = input<AdminCustomerRecord | null>(null);
  readonly closed = output<void>();

  protected readonly ordersLoading = signal(false);
  protected readonly ordersError = signal<string | null>(null);
  protected readonly orders = signal<AdminOrderSummary[]>([]);

  protected readonly lifetimeSpentUsd = computed(() =>
    this.orders().reduce((sum, item) => sum + Number(item.totalUsd || 0), 0),
  );

  constructor() {
    effect(() => {
      const target = this.customer();
      if (!target) {
        this.orders.set([]);
        this.ordersError.set(null);
        this.ordersLoading.set(false);
        return;
      }
      void this.loadOrdersFor(target);
    });
  }

  protected reloadOrders(): void {
    const target = this.customer();
    if (target) void this.loadOrdersFor(target);
  }

  private async loadOrdersFor(customer: AdminCustomerRecord): Promise<void> {
    const query = (customer.email || customer.phone || '').trim();
    if (!query) {
      this.orders.set([]);
      this.ordersError.set(null);
      this.ordersLoading.set(false);
      return;
    }

    this.ordersLoading.set(true);
    this.ordersError.set(null);
    try {
      const res = await this.api.fetchAdminOrders({ search: query, limit: 25 });
      this.orders.set(res.results || []);
    } catch (err) {
      this.ordersError.set(extractError(err, 'Unable to load orders for this customer.'));
      this.orders.set([]);
    } finally {
      this.ordersLoading.set(false);
    }
  }

  protected statusBadge(status: string) {
    return resolveStatusBadge(status);
  }
}
