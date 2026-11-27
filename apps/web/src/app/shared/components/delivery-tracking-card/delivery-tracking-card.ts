import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DeliveryShipment } from '@ec/types';
import { ApiService } from '../../../core/services/api.service';
import { DeliveryMapViewComponent } from '../delivery-map-view/delivery-map-view';
import { DeliveryTimelineComponent } from '../delivery-timeline/delivery-timeline';

@Component({
  selector: 'app-delivery-tracking-card',
  standalone: true,
  imports: [RouterLink, DeliveryMapViewComponent, DeliveryTimelineComponent],
  template: `
    <div class="border border-border bg-paper shadow-sm overflow-hidden mb-6">
      <div class="border-b border-border bg-canvas/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            [class]="
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ' +
              (isDelivered()
                ? 'bg-forest/10 text-forest'
                : isEnRoute()
                  ? 'bg-sky-500/10 text-sky-600 animate-pulse'
                  : 'bg-ink/5 text-ink')
            "
            aria-hidden="true"
          >
            {{ isDelivered() ? '✓' : isEnRoute() ? '🏍️' : '📦' }}
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="type-label text-[10px] uppercase tracking-wider text-ink-soft">
                Live Fulfillment Tracking
              </span>
              <span
                [class]="
                  'rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ' +
                  (isDelivered()
                    ? 'bg-forest/10 text-forest border-forest/30'
                    : isEnRoute()
                      ? 'bg-sky-500/10 text-sky-700 border-sky-500/30'
                      : 'bg-amber-500/10 text-amber-700 border-amber-500/30')
                "
              >
                {{ shipment().status.replaceAll('_', ' ') }}
              </span>
            </div>
            <div class="flex items-center gap-2 mt-0.5">
              <span class="text-xs font-bold text-ink tabular-nums">
                {{ shipment().trackingNumber }}
              </span>
              <span class="text-ink-soft text-xs">•</span>
              <span class="text-xs text-ink-soft">{{ shipment().courierName }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            (click)="handleRefresh()"
            [disabled]="isRefreshing()"
            class="type-label inline-flex items-center gap-1 border border-border bg-paper px-3 py-1.5 text-[11px] uppercase tracking-wider text-ink hover:bg-canvas transition-colors cursor-pointer disabled:opacity-50"
          >
            <span [class]="isRefreshing() ? 'animate-spin' : ''" aria-hidden="true">↻</span>
            <span>{{ isRefreshing() ? 'Updating...' : 'Refresh' }}</span>
          </button>

          <button
            type="button"
            (click)="isMapOpen.set(!isMapOpen())"
            [class]="
              'type-label inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wider transition-colors cursor-pointer ' +
              (isMapOpen()
                ? 'border-ink bg-ink text-paper'
                : 'border-border bg-paper text-ink hover:bg-canvas')
            "
          >
            <span aria-hidden="true">🗺️</span>
            <span>{{ isMapOpen() ? 'Hide Map' : 'View Live Map' }}</span>
          </button>
        </div>
      </div>

      <div class="p-4 sm:p-5 border-b border-border bg-paper">
        <div class="grid grid-cols-4 gap-2">
          @for (step of steps; track step.code; let idx = $index) {
            <div class="flex flex-col gap-1.5">
              <div class="h-1.5 w-full rounded-full bg-border overflow-hidden">
                <div
                  [class]="
                    'h-full transition-all duration-500 ' +
                    (idx <= currentStepIndex()
                      ? isDelivered()
                        ? 'bg-forest'
                        : 'bg-sky-600'
                      : 'w-0')
                  "
                  [style.width]="idx <= currentStepIndex() ? '100%' : '0%'"
                ></div>
              </div>
              <div class="flex items-center justify-between">
                <span
                  [class]="
                    'text-[10px] sm:text-[11px] font-medium truncate ' +
                    (idx === currentStepIndex()
                      ? 'text-ink font-semibold'
                      : idx < currentStepIndex()
                        ? 'text-ink-soft'
                        : 'text-ink-soft/50')
                  "
                >
                  {{ step.label }}
                </span>
              </div>
            </div>
          }
        </div>
      </div>

      @if (isMapOpen()) {
        <div class="p-4 sm:p-5 border-b border-border bg-canvas/20">
          <app-delivery-map-view [shipment]="shipment()" height="320px" />
        </div>
      }

      <div class="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border border-b border-border bg-paper text-xs">
        <div class="p-4 flex flex-col justify-between">
          <span class="type-label text-[10px] uppercase tracking-wider text-ink-soft">
            Courier &amp; Vehicle
          </span>
          <div class="mt-1">
            <p class="font-semibold text-ink">
              {{ shipment().driverName || 'Express Courier Rider' }}
            </p>
            <p class="text-[11px] text-ink-soft">
              {{ shipment().vehicleInfo || 'Honda Dream 125' }}
            </p>
          </div>
          @if (shipment().driverPhone) {
            <div class="mt-2">
              <a
                [href]="'tel:' + shipment().driverPhone!.replaceAll(' ', '')"
                class="type-label inline-flex items-center gap-1.5 text-xs text-ctrl-red font-semibold hover:underline"
              >
                <span>📞 Call Rider</span>
                <span class="tabular-nums">({{ shipment().driverPhone }})</span>
              </a>
            </div>
          }
        </div>

        <div class="p-4 flex flex-col justify-between">
          <span class="type-label text-[10px] uppercase tracking-wider text-ink-soft">
            Delivery Destination
          </span>
          <div class="mt-1">
            <p class="font-semibold text-ink">{{ shipment().recipientName }}</p>
            <p class="text-[11px] text-ink-soft line-clamp-2">
              {{ shipment().destinationAddress || shipment().destinationCity }}
            </p>
          </div>
          <p class="text-[10px] text-ink-soft mt-1">
            Phone: <strong class="text-ink tabular-nums">{{ shipment().recipientPhone }}</strong>
          </p>
        </div>

        <div class="p-4 flex flex-col justify-between">
          <span class="type-label text-[10px] uppercase tracking-wider text-ink-soft">
            Estimated Delivery
          </span>
          <div class="mt-1">
            <p class="text-sm font-bold text-ink tabular-nums">{{ formattedEta() }}</p>
            <p class="text-[11px] text-forest font-medium mt-0.5">
              {{ isDelivered() ? 'Delivered to Doorstep' : 'On schedule · Clothes Express' }}
            </p>
          </div>
          <div class="mt-2 flex items-center justify-between text-[11px]">
            <button
              type="button"
              (click)="isTimelineOpen.set(!isTimelineOpen())"
              class="text-ink underline hover:text-ctrl-red transition-colors cursor-pointer"
            >
              {{ isTimelineOpen() ? 'Hide Milestones ↑' : 'View Milestones History ↓' }}
            </button>
            <a
              [routerLink]="['/tracking', shipment().trackingNumber]"
              class="text-ctrl-red font-semibold hover:underline"
            >
              Tracking Portal →
            </a>
          </div>
        </div>
      </div>

      @if (isTimelineOpen()) {
        <div class="p-5 sm:p-6 bg-canvas/30 border-t border-border">
          <span class="type-label text-[10px] uppercase tracking-widest text-ink-soft block mb-4">
            Chronological Delivery Milestones
          </span>
          <app-delivery-timeline [events]="shipment().timeline" />
        </div>
      }
    </div>
  `,
})
export class DeliveryTrackingCardComponent {
  private readonly api = inject(ApiService);

  readonly initialShipment = input.required<DeliveryShipment>();
  readonly showMapByDefault = input(true);

  protected readonly shipment = signal<DeliveryShipment>({} as DeliveryShipment);
  protected readonly isMapOpen = signal(true);
  protected readonly isRefreshing = signal(false);
  protected readonly isTimelineOpen = signal(false);

  protected readonly steps = [
    { label: 'Order Confirmed', code: 'ORDER_CONFIRMED' },
    { label: 'Packed at Hub', code: 'PACKED' },
    { label: 'Out for Delivery', code: 'OUT_FOR_DELIVERY' },
    { label: 'Delivered', code: 'DELIVERED' },
  ];

  protected readonly isDelivered = computed(() => this.shipment().status === 'DELIVERED');
  protected readonly isEnRoute = computed(() => this.shipment().status === 'OUT_FOR_DELIVERY');
  protected readonly currentStepIndex = computed(() => {
    const status = this.shipment().status;
    if (status === 'DELIVERED') return 3;
    if (status === 'OUT_FOR_DELIVERY') return 2;
    if (status === 'PACKED' || status === 'PICKED_UP') return 1;
    return 0;
  });

  protected readonly formattedEta = computed(() => {
    const eta = this.shipment().estimatedDeliveryAt;
    if (!eta) return 'Same Day Delivery';
    return new Date(eta).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  constructor() {
    effect(() => {
      this.shipment.set(this.initialShipment());
    });
    effect(() => {
      this.isMapOpen.set(this.showMapByDefault());
    });
  }

  protected async handleRefresh(): Promise<void> {
    this.isRefreshing.set(true);
    try {
      const updated = await this.api.fetchDeliveryTracking(this.shipment().trackingNumber);
      if (updated) {
        this.shipment.set(updated);
      }
    } finally {
      this.isRefreshing.set(false);
    }
  }
}
