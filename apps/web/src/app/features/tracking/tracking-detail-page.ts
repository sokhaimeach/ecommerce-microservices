import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeliveryShipment } from '@ec/types';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { DeliveryTrackingCardComponent } from '../../shared/components/delivery-tracking-card/delivery-tracking-card';

@Component({
  selector: 'app-tracking-detail-page',
  standalone: true,
  imports: [RouterLink, DeliveryTrackingCardComponent],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
              Live Shipment Portal
            </span>
            <h1 class="type-display mt-1 text-2xl sm:text-3xl font-bold text-ink tabular-nums">
              Tracking {{ trackingNumber() }}
            </h1>
          </div>
          <a
            routerLink="/tracking"
            class="type-label border border-border bg-paper px-4 py-2 text-xs uppercase tracking-wider text-ink hover:border-ink"
          >
            ← Track Another Parcel
          </a>
        </div>

        @if (isLoading()) {
          <div class="border border-border bg-paper p-12 text-center animate-pulse">
            <p class="type-label text-xs uppercase tracking-widest text-ink-soft">
              Fetching Courier Telemetry...
            </p>
          </div>
        } @else if (shipment(); as live) {
          <app-delivery-tracking-card [initialShipment]="live" [showMapByDefault]="true" />
        } @else {
          <div class="border border-border bg-paper p-10 text-center space-y-4">
            <h2 class="type-display text-xl font-bold text-ink">Tracking Number Not Found</h2>
            <p class="text-xs text-ink-soft max-w-md mx-auto">
              We could not locate a live courier dispatch record for
              <span class="font-mono font-semibold text-ink">{{ trackingNumber() }}</span>. Please
              double-check your reference code or check your order invoice.
            </p>
            <div class="pt-2">
              <a
                routerLink="/tracking"
                class="type-label inline-flex bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft"
              >
                Try Another Code
              </a>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class TrackingDetailPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);

  protected readonly trackingNumber = signal('');
  protected readonly shipment = signal<DeliveryShipment | null>(null);
  protected readonly isLoading = signal(true);

  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const num = params.get('trackingNumber') || '';
      this.trackingNumber.set(num);
      if (num) {
        this.titleService.setTitle(`Track ${num} | Clothes™`);
        void this.loadTracking(num);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  private async loadTracking(num: string): Promise<void> {
    this.isLoading.set(true);
    try {
      const data = await this.api.fetchDeliveryTracking(num);
      this.shipment.set(data);
    } finally {
      this.isLoading.set(false);
    }
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
