import { DecimalPipe } from '@angular/common';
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
import { DeliveryShipment } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcCardComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-rider-tracking-page',
  standalone: true,
  imports: [
    DecimalPipe,
    RouterLink,
    EcCardComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-lg px-4 py-10">
      <ec-card variant="default" padding="lg">
        <div class="flex items-start justify-between gap-3 border-b border-ec-border pb-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-ec-accent">
              Authenticated Courier Console
            </p>
            <h1 class="ec-tabular-nums mt-1 text-xl font-bold text-ec-ink">
              {{ trackingNumber() }}
            </h1>
          </div>
          <ec-badge [tone]="isSharing() ? 'success' : 'neutral'" [dot]="true">
            {{ isSharing() ? 'GPS Live' : 'Idle' }}
          </ec-badge>
        </div>

        @if (shipment(); as s) {
          <div class="mt-4 rounded-[6px] border border-ec-border bg-ec-subtle p-3.5 text-xs">
            <p class="font-semibold text-ec-ink">{{ s.recipientName }} · {{ s.recipientPhone }}</p>
            <p class="mt-0.5 text-ec-ink-secondary">{{ s.destinationAddress }}, {{ s.destinationCity }}</p>
          </div>
        }

        <div class="mt-4 flex flex-col gap-2 rounded-[6px] border border-ec-border bg-ec-surface p-3.5 text-xs">
          <div class="flex justify-between">
            <span class="text-ec-ink-secondary">Last Coordinates</span>
            <span class="ec-tabular-nums font-semibold text-ec-ink">
              @if (coords(); as c) {
                {{ c.lat | number: '1.5-5' }}, {{ c.lng | number: '1.5-5' }}
              } @else {
                Waiting for GPS signal
              }
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-ec-ink-secondary">Telemetry Pings</span>
            <span class="ec-tabular-nums font-semibold text-ec-ink">{{ pingCount() }}</span>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="mt-4">
            <ec-alert tone="danger">{{ errorMessage() }}</ec-alert>
          </div>
        }

        <div class="mt-5 flex flex-col gap-2.5">
          @if (!isSharing()) {
            <ec-button variant="primary" size="lg" [fullWidth]="true" (pressed)="startGpsShare()">
              Start Live GPS Broadcast
            </ec-button>
          } @else {
            <ec-button variant="danger" size="lg" [fullWidth]="true" (pressed)="stopGpsShare()">
              Stop GPS Broadcast
            </ec-button>
          }

          <a
            ecButton
            ecButtonVariant="outline"
            ecButtonSize="md"
            [ecButtonFullWidth]="true"
            [routerLink]="['/tracking', trackingNumber()]"
          >
            View Customer Tracking Page
          </a>
        </div>
      </ec-card>
    </div>
  `,
})
export class RiderTrackingPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly trackingNumber = signal<string>('');
  protected readonly shipment = signal<DeliveryShipment | null>(null);
  protected readonly isSharing = signal<boolean>(false);
  protected readonly coords = signal<{ lat: number; lng: number } | null>(null);
  protected readonly pingCount = signal<number>(0);
  protected readonly errorMessage = signal<string | null>(null);

  private watchId: number | null = null;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const num = params.get('trackingNumber') ?? '';
        this.trackingNumber.set(num);
        this.titleService.setTitle(`Rider Dispatch ${num} | CLOTHES`);
        void this.loadShipment(num);
      });

    this.destroyRef.onDestroy(() => this.stopGpsShare());
  }

  protected startGpsShare(): void {
    this.errorMessage.set(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.errorMessage.set('Geolocation is not supported on this device.');
      return;
    }

    this.isSharing.set(true);
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.coords.set({ lat, lng });
        void this.pushCoords(lat, lng, pos.coords.heading, pos.coords.speed);
      },
      (err) => {
        this.errorMessage.set(err.message || 'Unable to acquire GPS location.');
        this.stopGpsShare();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
  }

  protected stopGpsShare(): void {
    if (this.watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isSharing.set(false);
  }

  private async pushCoords(
    latitude: number,
    longitude: number,
    heading: number | null,
    speed: number | null,
  ): Promise<void> {
    const ok = await this.api.updateRiderLocation(this.trackingNumber(), {
      latitude,
      longitude,
      heading,
      speed,
    });
    if (ok) {
      this.pingCount.update((c) => c + 1);
    } else {
      this.errorMessage.set('Location sync failed. Verify courier authentication.');
    }
  }

  private async loadShipment(num: string): Promise<void> {
    const detail = await this.api.fetchDeliveryTracking(num);
    this.shipment.set(detail);
  }
}
