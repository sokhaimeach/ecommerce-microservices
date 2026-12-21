import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-personal-info-tab',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="border border-border bg-paper p-6 sm:p-8 shadow-xs space-y-6">
      <div class="border-b border-border pb-4">
        <h2 class="type-display text-xl font-bold text-ink">Personal Information</h2>
        <p class="mt-1 text-xs text-ink-soft">
          Keep your contact details updated for fast Phnom Penh &amp; provincial courier dispatch.
        </p>
      </div>

      <form (ngSubmit)="saveProfile()" novalidate class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="prof-name" class="block text-xs font-semibold text-ink mb-1">
              Full Name <span class="text-ctrl-red">*</span>
            </label>
            <input
              id="prof-name"
              name="name"
              type="text"
              autocomplete="name"
              required
              [ngModel]="name()"
              (ngModelChange)="name.set($event)"
              (blur)="markTouched('name')"
              [attr.aria-invalid]="fieldError('name') ? 'true' : null"
              aria-describedby="prof-name-error"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
            @if (fieldError('name'); as error) { <p id="prof-name-error" class="mt-1 text-xs font-medium text-ctrl-red">{{ error }}</p> }
          </div>

          <div>
            <label for="prof-email" class="block text-xs font-semibold text-ink mb-1">
              Email Address
            </label>
            <input
              id="prof-email"
              name="email"
              type="email"
              autocomplete="email"
              spellcheck="false"
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
              (blur)="markTouched('email')"
              [attr.aria-invalid]="fieldError('email') ? 'true' : null"
              aria-describedby="prof-email-error"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
            @if (fieldError('email'); as error) { <p id="prof-email-error" class="mt-1 text-xs font-medium text-ctrl-red">{{ error }}</p> }
          </div>

          <div>
            <label for="prof-phone" class="block text-xs font-semibold text-ink mb-1">
              Mobile Phone
            </label>
            <p id="hint-prof-phone" class="text-[11px] text-ink-soft mb-1.5">
              Format: 012 345 678 or +855 12 345 678
            </p>
            <input
              id="prof-phone"
              name="phone"
              type="tel"
              inputmode="tel"
              autocomplete="tel"
              aria-describedby="hint-prof-phone"
              [ngModel]="phone()"
              (ngModelChange)="phone.set($event)"
              (blur)="markTouched('phone')"
              [attr.aria-invalid]="fieldError('phone') ? 'true' : null"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
            />
            @if (fieldError('phone'); as error) { <p id="prof-phone-error" class="mt-1 text-xs font-medium text-ctrl-red">{{ error }}</p> }
          </div>

          <div>
            <label for="prof-telegram" class="block text-xs font-semibold text-ink mb-1">
              Telegram Handle
            </label>
            <p id="hint-prof-tg" class="text-[11px] text-ink-soft mb-1.5">
              Used for direct rider delivery coordination.
            </p>
            <input
              id="prof-telegram"
              name="telegram"
              type="text"
              spellcheck="false"
              aria-describedby="hint-prof-tg"
              [ngModel]="telegram()"
              (ngModelChange)="telegram.set($event)"
              placeholder="@username"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
            />
          </div>
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="submit"
            class="type-label bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft cursor-pointer"
          >
            Save Personal Details
          </button>
        </div>
      </form>
    </div>
  `,
})
export class PersonalInfoTabComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly phone = signal('');
  protected readonly telegram = signal('');
  protected readonly touched = signal<Record<string, boolean>>({});
  protected readonly submitted = signal(false);
  private readonly errors = computed<Record<string, string>>(() => {
    const errors: Record<string, string> = {};
    if (this.name().trim().length < 2) errors['name'] = 'Please enter your full name.';
    const email = this.email().trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors['email'] = 'Enter a valid email address.';
    const phone = this.phone().replace(/[\s()-]/g, '');
    if (phone && !/^(?:\+855|0)\d{8,9}$/.test(phone)) errors['phone'] = 'Enter a valid Cambodian mobile number.';
    return errors;
  });

  constructor() {
    effect(() => {
      const u = this.auth.user();
      if (!u) return;
      this.name.set(u.name || '');
      this.email.set(u.email || '');
      this.phone.set(u.phone || '');
      this.telegram.set(u.telegram || '');
    });
  }

  protected saveProfile(): void {
    this.submitted.set(true);
    const errors = this.errors();
    const firstInvalid = ['name', 'email', 'phone'].find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(`prof-${firstInvalid}`)?.focus();
      return;
    }

    this.auth.updateUser({
      name: this.name().trim(),
      email: this.email().trim(),
      phone: this.phone().trim(),
      telegram: this.telegram().trim(),
    });
    this.toast.show('Personal details updated.');
    this.submitted.set(false);
  }

  protected markTouched(field: string): void { this.touched.update((current) => ({ ...current, [field]: true })); }
  protected fieldError(field: string): string | null { return this.submitted() || this.touched()[field] ? this.errors()[field] || null : null; }
}
