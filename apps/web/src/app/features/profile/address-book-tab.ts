import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { CAMBODIA_PROVINCES, PHNOM_PENH_KHANS } from '../../core/utils/cambodia-locations';

@Component({
  selector: 'app-address-book-tab',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="border border-border bg-paper p-6 sm:p-8 shadow-xs space-y-6">
      <div class="border-b border-border pb-4">
        <h2 class="type-display text-xl font-bold text-ink">Cambodia Address Book</h2>
        <p class="mt-1 text-xs text-ink-soft">
          Default address pre-filled during express checkout.
        </p>
      </div>

      <form (ngSubmit)="saveAddress()" novalidate class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="addr-province" class="block text-xs font-semibold text-ink mb-1">
              City / Province
            </label>
            <select
              id="addr-province"
              name="cityProvince"
              autocomplete="address-level1"
              [ngModel]="cityProvince()"
              (ngModelChange)="onProvinceChange($event)"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            >
              @for (prov of provinces; track prov) {
                <option [value]="prov">{{ prov }}</option>
              }
            </select>
          </div>

          <div>
            <label for="addr-khan" class="block text-xs font-semibold text-ink mb-1">
              Khan / District
            </label>
            @if (cityProvince() === 'Phnom Penh') {
              <select
                id="addr-khan"
                name="khanDistrict"
                autocomplete="address-level2"
                [ngModel]="khanDistrict()"
                (ngModelChange)="khanDistrict.set($event)"
              [attr.aria-invalid]="submitted() && cityProvince() === 'Phnom Penh' && !khanDistrict().trim() ? 'true' : null"
                class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
              >
                <option value="">Select Khan</option>
                @for (k of khans; track k) {
                  <option [value]="k">{{ k }}</option>
                }
              </select>
            } @else {
              <input
                id="addr-khan"
                name="khanDistrict"
                type="text"
                autocomplete="address-level2"
                [ngModel]="khanDistrict()"
                (ngModelChange)="khanDistrict.set($event)"
                placeholder="District / Town"
                class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
              />
            }
            @if (submitted() && cityProvince() === 'Phnom Penh' && !khanDistrict().trim()) { <p class="mt-1 text-xs font-medium text-ctrl-red">Select a delivery Khan.</p> }
          </div>

          <div>
            <label for="addr-sangkat" class="block text-xs font-semibold text-ink mb-1">
              Sangkat / Commune
            </label>
            <input
              id="addr-sangkat"
              name="sangkatCommune"
              type="text"
              autocomplete="address-level3"
              [ngModel]="sangkatCommune()"
              (ngModelChange)="sangkatCommune.set($event)"
              placeholder="Boeung Keng Kang 1"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label for="addr-landmark" class="block text-xs font-semibold text-ink mb-1">
              Nearby Landmark
            </label>
            <input
              id="addr-landmark"
              name="landmark"
              type="text"
              [ngModel]="landmark()"
              (ngModelChange)="landmark.set($event)"
              placeholder="Near Brown Coffee"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div class="sm:col-span-2">
            <label for="addr-street" class="block text-xs font-semibold text-ink mb-1">
              Street Address / House #
            </label>
            <input
              id="addr-street"
              name="streetAddress"
              type="text"
              autocomplete="street-address"
              [ngModel]="streetAddress()"
              (ngModelChange)="streetAddress.set($event)"
              [attr.aria-invalid]="submitted() && !streetAddress().trim() ? 'true' : null"
              placeholder="House #42, Street 310"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
            @if (submitted() && !streetAddress().trim()) { <p class="mt-1 text-xs font-medium text-ctrl-red">Street address is required.</p> }
          </div>
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="submit"
            class="type-label bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft cursor-pointer"
          >
            Save Address
          </button>
        </div>
      </form>
    </div>
  `,
})
export class AddressBookTabComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly provinces = CAMBODIA_PROVINCES;
  protected readonly khans = PHNOM_PENH_KHANS;

  protected readonly cityProvince = signal('Phnom Penh');
  protected readonly khanDistrict = signal('');
  protected readonly sangkatCommune = signal('');
  protected readonly streetAddress = signal('');
  protected readonly landmark = signal('');
  protected readonly submitted = signal(false);

  constructor() {
    effect(() => {
      const addr = this.auth.user()?.address;
      if (!addr) return;
      this.cityProvince.set(addr.cityProvince || 'Phnom Penh');
      this.khanDistrict.set(addr.khanDistrict || '');
      this.sangkatCommune.set(addr.sangkatCommune || '');
      this.streetAddress.set(addr.streetAddress || '');
      this.landmark.set(addr.landmark || '');
    });
  }

  protected onProvinceChange(prov: string): void {
    this.cityProvince.set(prov);
    if (prov !== 'Phnom Penh') {
      this.khanDistrict.set('');
    }
  }

  protected saveAddress(): void {
    this.submitted.set(true);
    if (this.cityProvince() === 'Phnom Penh' && !this.khanDistrict().trim()) {
      document.getElementById('addr-khan')?.focus();
      return;
    }
    if (!this.streetAddress().trim()) {
      document.getElementById('addr-street')?.focus();
      return;
    }

    this.auth.updateUser({
      address: {
        cityProvince: this.cityProvince(),
        khanDistrict: this.khanDistrict().trim(),
        sangkatCommune: this.sangkatCommune().trim(),
        streetAddress: this.streetAddress().trim(),
        landmark: this.landmark().trim(),
        country: 'Cambodia',
      },
    });
    this.toast.show('Delivery address saved.');
    this.submitted.set(false);
  }
}
