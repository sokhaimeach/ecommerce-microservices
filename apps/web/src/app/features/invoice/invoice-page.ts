import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Order } from '@ec/types';
import {
  EcBadgeComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { buildSafeInvoiceHtml } from '../../core/utils/safe-invoice-html';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';

@Component({
  selector: 'app-invoice-page',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    OrderStepperComponent,
    EcMoneyComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcSkeletonComponent,
    EcEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-12">
      <div class="no-print">
        <app-order-stepper [currentStep]="3" />
      </div>

      @if (loading()) {
        <div class="mt-6 flex flex-col gap-4">
          <ec-skeleton variant="kpi-card" />
          <ec-skeleton variant="table-row" />
          <ec-skeleton variant="table-row" />
        </div>
      } @else if (!order()) {
        <div class="mt-10">
          <ec-empty-state
            title="Invoice not found or access denied"
            description="Verify your order number or sign in to view your official tax invoice."
          >
            <div ecEmptyAction class="flex flex-wrap gap-2">
              <a ecButton ecButtonVariant="primary" routerLink="/profile" [queryParams]="{ tab: 'orders' }">
                View Order History
              </a>
              <a ecButton ecButtonVariant="outline" routerLink="/tracking">
                Track Parcel
              </a>
            </div>
          </ec-empty-state>
        </div>
      } @else if (order(); as ord) {
        <div class="no-print mt-4 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
            >
              Official Tax Invoice
            </h1>
            <p class="ec-tabular-nums text-xs text-ec-ink-secondary">
              Order {{ ord.id }} · {{ ord.createdAt | date: 'medium' }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <ec-button variant="outline" size="sm" (pressed)="printInvoice()">
              Print A4
            </ec-button>
            <ec-button variant="outline" size="sm" (pressed)="downloadSafeHtml(ord)">
              Download HTML
            </ec-button>
            @if (ord.trackingNumber) {
              <a
                ecButton
                ecButtonVariant="primary"
                ecButtonSize="sm"
                [routerLink]="['/tracking', ord.trackingNumber]"
              >
                Track Shipment
              </a>
            }
          </div>
        </div>

        <article
          class="printable-invoice-card flex flex-col gap-6 rounded-[10px] border border-ec-border bg-ec-surface p-6 sm:p-10"
        >
          <!-- Branded Monochrome SVG Print Header -->
          <header class="flex flex-col justify-between gap-4 border-b border-ec-border pb-6 sm:flex-row sm:items-start">
            <div class="flex flex-col gap-2">
              <img
                src="/brand/logo-monochrome.svg"
                alt="CLOTHES Refined Atelier"
                width="160"
                height="32"
                class="h-8 w-auto text-ec-ink"
              />
              <p class="text-xs text-ec-ink-secondary">
                CLOTHES Apparel Co. · Toul Kork Hub, Phnom Penh, Cambodia
              </p>
            </div>

            <div class="flex flex-col items-start gap-1.5 text-xs sm:items-end">
              <div class="flex items-center gap-2">
                <ec-badge [status]="ord.status ?? 'CONFIRMED'" [dot]="true" />
                <ec-badge [status]="ord.paymentStatus || 'PENDING'" />
              </div>
              <p class="ec-tabular-nums font-semibold text-ec-ink">{{ ord.id }}</p>
              @if (ord.trackingNumber) {
                <p class="ec-tabular-nums text-ec-ink-secondary">
                  Tracking: {{ ord.trackingNumber }}
                </p>
              }
            </div>
          </header>

          <!-- Customer & Shipping Details -->
          <section class="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div class="rounded-[6px] border border-ec-border bg-ec-subtle p-4">
              <p class="font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Recipient
              </p>
              <p class="mt-1.5 text-sm font-semibold text-ec-ink">{{ ord.customer.name }}</p>
              <p class="mt-0.5 text-ec-ink-secondary">{{ ord.customer.email }}</p>
              <p class="ec-tabular-nums text-ec-ink-secondary">{{ ord.customer.phone }}</p>
            </div>

            <div class="rounded-[6px] border border-ec-border bg-ec-subtle p-4">
              <p class="font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Delivery Address
              </p>
              <p class="mt-1.5 text-sm font-medium text-ec-ink">{{ ord.customer.address }}</p>
              <p class="mt-1 uppercase text-ec-ink-secondary">
                Payment: {{ ord.customer.paymentMethod || 'khqr' }}
              </p>
            </div>
          </section>

          <!-- Line Items -->
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-ec-border bg-ec-subtle text-left text-xs uppercase tracking-wider text-ec-ink-secondary">
                  <th class="px-3 py-2.5">Piece</th>
                  <th class="px-3 py-2.5 text-center">Qty</th>
                  <th class="px-3 py-2.5 text-right">Unit</th>
                  <th class="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ec-border">
                @for (item of ord.items; track item.id || item.productId) {
                  <tr>
                    <td class="px-3 py-3">
                      <div class="flex items-center gap-3">
                        <img
                          [src]="item.thumbnail || '/brand/logo-mark.svg'"
                          [alt]="item.title"
                          width="44"
                          height="55"
                          class="h-14 w-11 shrink-0 rounded-[4px] bg-ec-subtle object-cover"
                        />
                        <div>
                          <p class="font-semibold text-ec-ink">{{ item.title }}</p>
                          <p class="ec-tabular-nums text-xs text-ec-ink-secondary">
                            {{ item.sku || '' }}
                            @if (item.selectedSize) {
                              · {{ item.selectedSize }}
                            }
                            @if (item.selectedColor) {
                              · {{ item.selectedColor }}
                            }
                          </p>
                        </div>
                      </div>
                    </td>
                    <td class="ec-tabular-nums px-3 py-3 text-center">{{ item.quantity }}</td>
                    <td class="px-3 py-3 text-right">
                      <ec-money [amountUsd]="item.price" [showKhr]="false" size="sm" />
                    </td>
                    <td class="px-3 py-3 text-right">
                      <ec-money [amountUsd]="item.price * item.quantity" [showKhr]="false" size="sm" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Totals -->
          <footer class="flex flex-col items-end gap-2 border-t border-ec-border pt-4 text-sm">
            <div class="flex w-full max-w-xs justify-between">
              <span class="text-ec-ink-secondary">Subtotal</span>
              <ec-money [amountUsd]="ord.subtotal" [showKhr]="false" size="sm" />
            </div>
            <div class="flex w-full max-w-xs justify-between">
              <span class="text-ec-ink-secondary">Delivery</span>
              <ec-money [amountUsd]="ord.shippingCost" [showKhr]="false" size="sm" />
            </div>
            <div class="mt-2 flex w-full max-w-xs items-end justify-between border-t border-ec-border pt-3">
              <span class="font-semibold text-ec-ink">Grand Total</span>
              <ec-money [amountUsd]="ord.total" [amountKhr]="ord.totalKhr ?? null" layout="stacked" size="lg" />
            </div>
          </footer>
        </article>
      }
    </div>
  `,
})
export class InvoicePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly order = signal<Order | null>(null);
  protected readonly loading = signal<boolean>(true);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const orderId = params.get('orderId') ?? '';
        const token = this.route.snapshot.queryParamMap.get('token') ?? undefined;
        void this.loadInvoice(orderId, token);
      });
  }

  protected printInvoice(): void {
    window.print();
  }

  protected downloadSafeHtml(ord: Order): void {
    const html = buildSafeInvoiceHtml(ord);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoice-${ord.id}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private async loadInvoice(orderId: string, token?: string): Promise<void> {
    this.loading.set(true);
    this.order.set(null);
    try {
      const detail = await this.api.fetchOrderDetail(orderId, token);
      this.order.set(detail);
      if (detail) {
        this.titleService.setTitle(`Tax Invoice ${detail.id} | CLOTHES`);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
