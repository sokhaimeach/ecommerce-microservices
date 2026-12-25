import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeliveryShipment } from '@ec/types';
import {
  EcBadgeComponent,
  EcButtonLinkDirective,
  EcCardComponent,
  EcEmptyStateComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { DeliveryMapViewComponent } from '../../shared/components/delivery-map-view/delivery-map-view';

export interface FulfillmentStage {
  readonly key: string;
  readonly label: string;
  readonly caption: string;
}

export const FULFILLMENT_STAGES: readonly FulfillmentStage[] = [
  { key: 'CONFIRMED', label: 'Order Confirmed', caption: 'Payment verified and queued for atelier packing.' },
  { key: 'PACKED', label: 'Packed at Toul Kork Hub', caption: 'Garments inspected, steamed, and sealed.' },
  { key: 'PICKED_UP', label: 'Picked Up by Courier', caption: 'Handed off to Phnom Penh moto-courier.' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', caption: 'Courier en route to your delivery landmark.' },
  { key: 'DELIVERED', label: 'Delivered', caption: 'Parcel handed over to recipient.' },
];

export function mapTrackingStageIndex(status: string | null | undefined): number {
  const normalized = (status ?? '').trim().toUpperCase();
  switch (normalized) {
    case 'DELIVERED':
      return 4;
    case 'OUT_FOR_DELIVERY':
      return 3;
    case 'PICKED_UP':
    case 'IN_TRANSIT':
    case 'SHIPPED':
      return 2;
    case 'PACKED':
    case 'PROCESSING':
      return 1;
    default:
      return 0;
  }
}

@Component({
  selector: 'app-tracking-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    DeliveryMapViewComponent,
    EcCardComponent,
    EcBadgeComponent,
    EcButtonLinkDirective,
    EcSkeletonComponent,
    EcEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      @if (loading()) {
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div class="lg:col-span-5">
            <ec-skeleton variant="kpi-card" />
          </div>
          <div class="lg:col-span-7">
            <ec-skeleton variant="rect" height="22rem" />
          </div>
        </div>
      } @else if (!shipment()) {
        <ec-empty-state
          title="Tracking number not found"
          description="Double-check your KH tracking code and try searching again."
        >
          <div ecEmptyAction>
            <a ecButton ecButtonVariant="primary" routerLink="/tracking">Search Another Code</a>
          </div>
        </ec-empty-state>
      } @else if (shipment(); as s) {
        <header class="flex flex-wrap items-end justify-between gap-4 border-b border-ec-border pb-6">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
              Live Shipment Telemetry
            </p>
            <h1 class="ec-tabular-nums mt-1 text-2xl font-bold text-ec-ink sm:text-3xl">
              {{ s.trackingNumber }}
            </h1>
            <p class="mt-1 text-xs text-ec-ink-secondary">
              Order {{ s.orderNumber }} · {{ s.destinationCity }}
            </p>
          </div>
          <ec-badge [status]="s.status" [dot]="true" />
        </header>

        <div class="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <!-- Left: 5-Stage Vertical Stepper & Privacy-Masked Recipient Card -->
          <div class="flex flex-col gap-5 lg:col-span-5">
            <ec-card variant="default" padding="lg">
              <h2 class="text-sm font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Fulfillment Progress
              </h2>

              <ol class="mt-5 flex flex-col gap-5" aria-label="Delivery stages">
                @for (stage of stages; track stage.key; let idx = $index) {
                  <li class="flex items-start gap-3.5">
                    <span
                      class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
                      [class.border-ec-accent]="idx <= currentStageIndex()"
                      [class.bg-ec-accent]="idx <= currentStageIndex()"
                      [class.text-ec-accent-ink]="idx <= currentStageIndex()"
                      [class.border-ec-border-strong]="idx > currentStageIndex()"
                      [class.text-ec-ink-secondary]="idx > currentStageIndex()"
                      [attr.aria-current]="idx === currentStageIndex() ? 'step' : null"
                    >
                      {{ idx + 1 }}
                    </span>
                    <div>
                      <p
                        class="text-sm font-semibold"
                        [class.text-ec-ink]="idx <= currentStageIndex()"
                        [class.text-ec-ink-secondary]="idx > currentStageIndex()"
                      >
                        {{ stage.label }}
                      </p>
                      <p class="text-xs text-ec-ink-secondary">{{ stage.caption }}</p>
                    </div>
                  </li>
                }
              </ol>
            </ec-card>

            <ec-card variant="subtle" padding="md">
              <h2 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Recipient &amp; Courier
              </h2>
              <div class="mt-3 flex flex-col gap-1.5 text-xs">
                <p class="font-semibold text-ec-ink">
                  {{ s.recipientName }} · <span class="ec-tabular-nums">{{ s.recipientPhone }}</span>
                </p>
                <p class="text-ec-ink-secondary">{{ s.destinationAddress }}, {{ s.destinationCity }}</p>
                <p class="mt-1 text-ec-ink-secondary">
                  Courier: <strong class="text-ec-ink">{{ s.driverName || s.courierName }}</strong>
                  @if (s.vehicleInfo) {
                    · {{ s.vehicleInfo }}
                  }
                </p>
              </div>
            </ec-card>
          </div>

          <!-- Right: Leaflet + OSRM Route Map -->
          <div class="overflow-hidden rounded-[10px] border border-ec-border bg-ec-surface lg:col-span-7">
            <app-delivery-map-view [shipment]="s" />
          </div>
        </div>
      }
    </div>
  `,
})
export class TrackingDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly stages = FULFILLMENT_STAGES;
  protected readonly shipment = signal<DeliveryShipment | null>(null);
  protected readonly loading = signal<boolean>(true);

  protected readonly currentStageIndex = computed(() =>
    mapTrackingStageIndex(this.shipment()?.status),
  );

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const num = params.get('trackingNumber') ?? '';
        void this.loadTracking(num);
      });
  }

  private async loadTracking(trackingNumber: string): Promise<void> {
    this.loading.set(true);
    this.shipment.set(null);
    try {
      const detail = await this.api.fetchDeliveryTracking(trackingNumber);
      this.shipment.set(detail);
      if (detail) {
        this.titleService.setTitle(`Tracking ${detail.trackingNumber} | CLOTHES`);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
