import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeliveryShipment } from '@ec/types';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-rider-tracking-page',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  template: `
    <div class="min-h-screen bg-backdrop py-10 px-4 sm:px-6 lg:px-8">
      <div class="mx-auto max-w-lg border border-border bg-paper p-6 sm:p-8 shadow-sm space-y-6">
        <div class="flex items-start justify-between border-b border-border pb-4">
          <div>
            <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
              Courier Fleet Console
            </span>
            <h1 class="type-display mt-1 text-2xl font-bold text-ink tabular-nums">
              Rider Dispatch #{{ trackingNumber() }}
            </h1>
          </div>
          <span
            [class]="
              'rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ' +
              (isSharing()
                ? 'bg-forest/15 text-forest'
                : 'bg-canvas text-ink-soft border border-border')
            "
          >
            {{ isSharing() ? 'GPS LIVE' : 'IDLE' }}
          </span>
        </div>

        @if (shipment(); as s) {
          <div class="border border-border bg-backdrop/50 p-4 space-y-1.5 text-xs">
            <p class="font-bold text-ink">{{ s.recipientName }} · {{ s.recipientPhone }}</p>
            <p class="text-ink-soft">{{ s.destinationAddress }}, {{ s.destinationCity }}</p>
            <p class="text-ink-soft">
              Assigned Rider: <strong class="text-ink">{{ s.driverName || s.courierName }}</strong>
            </p>
          </div>
        }

        <div class="border border-border bg-canvas/40 p-4 space-y-2 text-xs">
          <div class="flex justify-between">
            <span class="text-ink-soft">Last Coordinates</span>
            <span class="font-mono text-ink font-semibold">
              @if (coords(); as c) {
                {{ c.lat | number: '1.5-5' }}, {{ c.lng | number: '1.5-5' }}
              } @else {
                Waiting for GPS signal...
              }
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-ink-soft">Telemetry Pings Sent</span>
            <span class="font-bold tabular-nums text-ink">{{ pingCount() }}</span>
          </div>
          @if (lastSyncAt(); as ts) {
            <div class="flex justify-between">
              <span class="text-ink-soft">Last Server Sync</span>
              <span class="text-forest font-semibold">{{ ts }}</span>
            </div>
          }
        </div>

        @if (gpsError(); as err) {
          <div role="alert" class="border border-ctrl-red/40 bg-ctrl-red/5 p-3.5 text-xs text-ctrl-red">
            {{ err }}
          </div>
        }

        <div class="flex flex-col gap-3">
          @if (!isSharing()) {
            <button
              type="button"
              (click)="startGpsShare()"
              class="type-label w-full h-12 bg-ink text-xs uppercase tracking-widest text-paper hover:bg-ink-soft cursor-pointer"
            >
              Start Live GPS Broadcast
            </button>
          } @else {
            <button
              type="button"
              (click)="stopGpsShare()"
              class="type-label w-full h-12 bg-ctrl-red text-xs uppercase tracking-widest text-paper hover:opacity-90 cursor-pointer"
            >
              Pause GPS Broadcast
            </button>
          }

          <button
            type="button"
            (click)="sendMockPhnomPenhStep()"
            class="type-label w-full h-10 border border-border bg-paper text-[11px] uppercase tracking-wider text-ink hover:border-ink cursor-pointer"
          >
            Simulate Phnom Penh Step Ping
          </button>
        </div>

        <div class="border-t border-border pt-4 flex items-center justify-between text-xs">
          <a
            [routerLink]="['/tracking', trackingNumber()]"
            class="font-semibold text-ctrl-red hover:underline"
          >
            Open Customer Map View →
          </a>
          <a routerLink="/" class="text-ink-soft hover:text-ink underline">Storefront</a>
        </div>
      </div>
    </div>
  `,
})
export class RiderTrackingPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);

  protected readonly trackingNumber = signal('');
  protected readonly shipment = signal<DeliveryShipment | null>(null);
  protected readonly isSharing = signal(false);
  protected readonly coords = signal<{ lat: number; lng: number } | null>(null);
  protected readonly pingCount = signal(0);
  protected readonly lastSyncAt = signal<string | null>(null);
  protected readonly gpsError = signal<string | null>(null);

  private watchId: number | null = null;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const num = params.get('trackingNumber') || '';
      this.trackingNumber.set(num);
      if (num) {
        this.titleService.setTitle(`Rider Dispatch ${num} | Clothes™`);
        void this.api.fetchDeliveryTracking(num).then((data) => this.shipment.set(data));
      }
    });
  }

  protected startGpsShare(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.gpsError.set('Geolocation is not supported in this browser.');
      return;
    }

    this.gpsError.set(null);
    this.isSharing.set(true);

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this.coords.set(next);
        void this.pushCoords(next.lat, next.lng, pos.coords.heading, pos.coords.speed);
      },
      (err) => {
        this.gpsError.set(`GPS unavailable: ${err.message}`);
        this.stopGpsShare();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );

    this.syncTimer = setInterval(() => {
      const curr = this.coords();
      if (curr) {
        void this.pushCoords(curr.lat, curr.lng);
      }
    }, 5000);
  }

  protected stopGpsShare(): void {
    this.isSharing.set(false);
    if (this.watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  protected async sendMockPhnomPenhStep(): Promise<void> {
    const base = this.coords() || { lat: 11.568, lng: 104.918 };
    const next = {
      lat: Number((base.lat - 0.0012).toFixed(6)),
      lng: Number((base.lng + 0.0011).toFixed(6)),
    };
    this.coords.set(next);
    await this.pushCoords(next.lat, next.lng, 125, 28);
  }

  private async pushCoords(
    latitude: number,
    longitude: number,
    heading?: number | null,
    speed?: number | null,
  ): Promise<void> {
    const num = this.trackingNumber();
    if (!num) return;
    await this.api.updateRiderLocation(num, {
      latitude,
      longitude,
      heading: heading ?? undefined,
      speed: speed ?? undefined,
    });
    this.pingCount.update((c) => c + 1);
    this.lastSyncAt.set(
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    );
  }

  ngOnDestroy(): void {
    this.stopGpsShare();
    this.routeSub.unsubscribe();
  }
}
