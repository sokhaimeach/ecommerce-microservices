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
import { AdminOrderDetail } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcDialogComponent,
  EcDrawerComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  ToastService,
  resolveStatusBadge,
} from '@ec/ui';
import { LucideExternalLink } from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';
import {
  OrderTransitionOption,
  getLegalOrderTransitions,
} from './order-state-machine.util';

@Component({
  selector: 'app-order-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcDrawerComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideExternalLink,
  ],
  template: `
    <ec-drawer
      [open]="orderNumber() !== null"
      side="right"
      [title]="orderNumber() ? 'Order ' + orderNumber() : 'Order details'"
      (closed)="closed.emit()"
    >
      @if (isLoading()) {
        <div class="space-y-3" aria-busy="true">
          <ec-skeleton variant="text" width="60%" height="1.5rem" />
          <ec-skeleton variant="rect" width="100%" height="6rem" />
          <ec-skeleton variant="rect" width="100%" height="8rem" />
        </div>
      } @else if (errorMessage(); as err) {
        <ec-alert tone="danger" title="Could not load order">
          <p>{{ err }}</p>
          <ec-button ecAlertAction variant="outline" size="sm" (pressed)="reload()">
            Retry
          </ec-button>
        </ec-alert>
      } @else if (order(); as ord) {
        <div class="space-y-5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              @let stBadge = statusBadge(ord.status);
              @let payBadge = statusBadge(ord.paymentStatus);
              <ec-badge [tone]="stBadge.tone" size="sm">{{ stBadge.label }}</ec-badge>
              <ec-badge [tone]="payBadge.tone" size="sm">Payment: {{ payBadge.label }}</ec-badge>
            </div>
            <a
              [routerLink]="['/orders', ord.orderNumber]"
              (click)="closed.emit()"
              class="inline-flex items-center gap-1 font-semibold text-[var(--ec-accent-primary)] hover:underline"
            >
              <span>Full page</span>
              <svg lucideExternalLink class="size-3.5" aria-hidden="true"></svg>
            </a>
          </div>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3.5 space-y-2.5"
          >
            <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Legal Next Actions
            </p>
            @if (legalTransitions().length === 0) {
              <p class="text-[var(--ec-text-secondary)]">
                This order is in a terminal state ({{ ord.status }}) with no further status
                transitions.
              </p>
            } @else {
              <div class="flex flex-wrap gap-2">
                @for (opt of legalTransitions(); track opt.nextStatus) {
                  <ec-button
                    [variant]="opt.variant"
                    size="sm"
                    [loading]="updating()"
                    (pressed)="onTransitionClick(opt)"
                  >
                    {{ opt.label }}
                  </ec-button>
                }
              </div>
            }
          </section>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-3.5 space-y-1.5"
          >
            <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Customer &amp; Delivery
            </p>
            <p class="font-semibold text-[var(--ec-text-primary)]">{{ ord.customerName }}</p>
            <p class="text-[var(--ec-text-secondary)]">{{ ord.customerEmail }} · {{ ord.customerPhone }}</p>
            <p class="text-[var(--ec-text-secondary)]">
              {{ ord.shippingAddress }}, {{ ord.cityProvince }}
            </p>
          </section>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] overflow-hidden"
          >
            <div class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-3.5 py-2 font-semibold text-[var(--ec-text-primary)]">
              Line Items ({{ ord.items.length }})
            </div>
            <div class="divide-y divide-[var(--ec-border-subtle)]">
              @for (item of ord.items; track $index) {
                <div class="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div class="min-w-0">
                    <p class="truncate font-semibold text-[var(--ec-text-primary)]">
                      {{ item.title }}
                    </p>
                    <p class="text-[11px] text-[var(--ec-text-muted)]">
                      Qty {{ item.quantity }}
                      @if (item.selectedSize) {
                        <span> · Size {{ item.selectedSize }}</span>
                      }
                      @if (item.selectedColor) {
                        <span> · {{ item.selectedColor }}</span>
                      }
                    </p>
                  </div>
                  <ec-money [amountUsd]="item.price * item.quantity" size="sm" />
                </div>
              }
            </div>
            <div
              class="flex items-center justify-between border-t border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-3.5 py-2.5 font-semibold"
            >
              <span class="text-[var(--ec-text-secondary)]">Order Total</span>
              <ec-money [amountUsd]="ord.totalUsd" [showKhr]="true" size="md" />
            </div>
          </section>
        </div>
      }
    </ec-drawer>

    <ec-dialog
      [open]="pendingCancel() !== null"
      title="Cancel order and release stock"
      size="sm"
      (closed)="pendingCancel.set(null)"
    >
      <div class="space-y-4 text-sm text-[var(--ec-text-secondary)]">
        <p>
          Cancelling <strong class="text-[var(--ec-text-primary)]">{{ orderNumber() }}</strong>
          will immediately release reserved inventory back to the storefront catalog. This action
          cannot be undone.
        </p>
        <div class="flex items-center justify-end gap-2">
          <ec-button variant="outline" size="sm" (pressed)="pendingCancel.set(null)">
            Keep order
          </ec-button>
          <ec-button variant="danger" size="sm" [loading]="updating()" (pressed)="confirmCancel()">
            Cancel &amp; release stock
          </ec-button>
        </div>
      </div>
    </ec-dialog>
  `,
})
export class OrderDrawerComponent {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);

  readonly orderNumber = input<string | null>(null);
  readonly closed = output<void>();
  readonly updated = output<void>();

  protected readonly order = signal<AdminOrderDetail | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly updating = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pendingCancel = signal<OrderTransitionOption | null>(null);

  protected readonly legalTransitions = computed(() => {
    const ord = this.order();
    if (!ord) return [];
    return getLegalOrderTransitions(ord.status, ord.allowedNextStatuses);
  });

  constructor() {
    effect(() => {
      const num = this.orderNumber();
      if (num) {
        void this.fetchOrder(num);
      } else {
        this.order.set(null);
        this.errorMessage.set(null);
      }
    });
  }

  protected reload(): void {
    const num = this.orderNumber();
    if (num) void this.fetchOrder(num);
  }

  private async fetchOrder(num: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      this.order.set(await this.api.fetchAdminOrderDetail(num));
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Unable to load order details.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onTransitionClick(opt: OrderTransitionOption): void {
    if (opt.requiresConfirm) {
      this.pendingCancel.set(opt);
      return;
    }
    void this.applyTransition(opt.nextStatus);
  }

  protected async confirmCancel(): Promise<void> {
    const opt = this.pendingCancel();
    if (!opt) return;
    this.pendingCancel.set(null);
    await this.applyTransition(opt.nextStatus);
  }

  private async applyTransition(nextStatus: string): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.updating.set(true);
    try {
      const updatedOrder = await this.api.updateAdminOrderStatus(num, {
        status: nextStatus,
        notes: `Status transitioned to ${nextStatus} from slide-over inspector`,
      });
      this.order.set(updatedOrder);
      this.toast.show({
        tone: 'success',
        title: 'Order updated',
        description: `${num} is now ${nextStatus}.`,
      });
      this.updated.emit();
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Transition rejected',
        description: err instanceof Error ? err.message : 'Order status update failed.',
      });
    } finally {
      this.updating.set(false);
    }
  }

  protected statusBadge(status: string | undefined) {
    return resolveStatusBadge(status || 'PENDING');
  }
}
