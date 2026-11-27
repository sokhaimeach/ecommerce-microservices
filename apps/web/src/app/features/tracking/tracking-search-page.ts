import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-tracking-search-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-backdrop py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div class="mx-auto max-w-2xl border border-border bg-paper p-7 sm:p-10 shadow-sm space-y-6">
        <div class="space-y-2 border-b border-border pb-5">
          <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
            Cambodia Courier Telemetry
          </span>
          <h1 class="type-display text-3xl sm:text-4xl font-bold text-ink">
            Track Your Parcel
          </h1>
          <p class="text-xs leading-relaxed text-ink-soft">
            Enter your Clothes™ dispatch tracking number to view live Phnom Penh GPS rider
            coordinates, road routing ETA, and milestone history.
          </p>
        </div>

        <form (ngSubmit)="onSearch()" novalidate class="space-y-4">
          <div>
            <label for="tracking-lookup-input" class="block text-xs font-semibold text-ink mb-1">
              Tracking Number <span class="text-ctrl-red">*</span>
            </label>
            <p id="hint-tracking-lookup" class="text-[11px] text-ink-soft mb-1.5">
              Example format: KH-TRK-2026001 or CLO-884210
            </p>
            <div class="flex flex-col sm:flex-row gap-3">
              <input
                id="tracking-lookup-input"
                name="trackingNumber"
                type="text"
                spellcheck="false"
                autocapitalize="characters"
                [ngModel]="trackingNumber()"
                (ngModelChange)="trackingNumber.set($event)"
                aria-describedby="hint-tracking-lookup error-tracking-lookup"
                [attr.aria-invalid]="errorMsg() ? 'true' : null"
                placeholder="Enter tracking number..."
                class="flex-1 border border-border bg-paper px-4 py-3 text-sm font-mono uppercase text-ink placeholder:text-placeholder placeholder:normal-case placeholder:font-sans"
              />
              <button
                type="submit"
                class="type-label bg-ink px-7 py-3 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft cursor-pointer shrink-0"
              >
                Track Shipment
              </button>
            </div>
            @if (errorMsg(); as err) {
              <p id="error-tracking-lookup" class="mt-1.5 text-xs font-medium text-ctrl-red">
                {{ err }}
              </p>
            }
          </div>
        </form>

        <div class="border-t border-border pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-soft">
          <span>Looking for a recent receipt?</span>
          <a
            routerLink="/profile"
            [queryParams]="{ tab: 'orders' }"
            class="font-semibold text-ink underline underline-offset-4 hover:text-ctrl-red"
          >
            View My Order History →
          </a>
        </div>
      </div>
    </div>
  `,
})
export class TrackingSearchPageComponent {
  private readonly router = inject(Router);

  protected readonly trackingNumber = signal('');
  protected readonly errorMsg = signal<string | null>(null);

  protected async onSearch(): Promise<void> {
    const clean = this.trackingNumber().trim().toUpperCase();
    if (clean.length < 3) {
      this.errorMsg.set('Please enter a valid tracking number.');
      document.getElementById('tracking-lookup-input')?.focus();
      return;
    }

    this.errorMsg.set(null);
    await this.router.navigate(['/tracking', clean]);
  }
}
