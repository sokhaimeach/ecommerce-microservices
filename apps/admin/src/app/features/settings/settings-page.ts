import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcSkeletonComponent,
  EcThemeToggleComponent,
  ToastService,
  formatUsd,
} from '@ec/ui';
import { LucidePencil, LucideRefreshCw, LucideShieldCheck } from '@lucide/angular';
import {
  AdminApiService,
  AdminShippingMethodPayload,
  AdminShippingMethodRecord,
  ServiceReadinessProbe,
} from '../../core/services/admin-api.service';
import { AdminSessionService } from '../../core/services/admin-session.service';
import { ShippingMethodDialogComponent } from './shipping-method-dialog';

function extractError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
      for (const val of Object.values(rec)) {
        if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
        if (typeof val === 'string' && val) return val;
      }
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-settings-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    ShippingMethodDialogComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSkeletonComponent,
    EcThemeToggleComponent,
    LucidePencil,
    LucideRefreshCw,
    LucideShieldCheck,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Operations Settings
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Configure Cambodia shipping tiers, inspect verified settlement rules, monitor
            microservice readiness, and manage your staff account.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <ec-theme-toggle />
        </div>
      </div>

      <section
        aria-label="Cambodia shipping tiers"
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:p-5"
      >
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
              Cambodia Shipping Tiers &amp; Rates
            </h2>
            <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
              Persisted in order-service. Rate updates take effect immediately on Storefront
              checkout.
            </p>
          </div>
          <ec-button variant="outline" size="sm" [loading]="shippingLoading()" (pressed)="loadShipping()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Reload tiers</span>
          </ec-button>
        </div>

        @if (shippingError(); as err) {
          <ec-alert tone="danger" title="Could not load shipping methods">
            <p>{{ err }}</p>
            <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadShipping()">
              Retry
            </ec-button>
          </ec-alert>
        } @else if (shippingLoading()) {
          <div class="space-y-2" aria-busy="true">
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
          </div>
        } @else {
          <div class="overflow-x-auto rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)]">
            <table class="w-full min-w-[640px] text-left text-xs">
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-4 py-3">Method &amp; Code</th>
                  <th scope="col" class="px-4 py-3">Rate (USD)</th>
                  <th scope="col" class="px-4 py-3">Delivery Window</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (m of shippingMethods(); track m.id) {
                  <tr class="hover:bg-[var(--ec-bg-subtle)]/70">
                    <td class="px-4 py-3">
                      <div class="font-semibold text-[var(--ec-text-primary)]">{{ m.name }}</div>
                      <div class="font-mono text-[11px] text-[var(--ec-text-muted)]">{{ m.code }}</div>
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 font-semibold text-[var(--ec-text-primary)]">
                      {{ formatUsd(m.rateUsd) }}
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ m.estimatedDeliveryDays }}
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="m.isActive ? 'success' : 'neutral'" size="sm">
                        {{ m.isActive ? 'Active' : 'Inactive' }}
                      </ec-badge>
                    </td>
                    <td class="px-4 py-3 text-right">
                      <ec-button variant="outline" size="sm" (pressed)="openShippingEdit(m)">
                        <svg lucidePencil class="size-3.5" aria-hidden="true"></svg>
                        <span>Edit</span>
                      </ec-button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-label="Verified store rules"
          class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:p-5"
        >
          <div>
            <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
              Verified Currency &amp; Fulfillment Rules
            </h2>
            <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
              Authoritative backend rules enforced by order-service and product-service.
            </p>
          </div>

          <dl class="divide-y divide-[var(--ec-border-subtle)] text-xs">
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-[var(--ec-text-secondary)]">KHR Exchange Rate</dt>
              <dd class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">
                4,100 ៛ per $1.00 USD
              </dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-[var(--ec-text-secondary)]">Default VAT / Tax Rate</dt>
              <dd class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">10%</dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-[var(--ec-text-secondary)]">Free Phnom Penh Standard Threshold</dt>
              <dd class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">
                Orders &gt;= $100.00 USD
              </dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-[var(--ec-text-secondary)]">Stock Reservation Hold TTL</dt>
              <dd class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">
                15 minutes (60s sweeper)
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-label="Microservice readiness diagnostics"
          class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:p-5"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
                Microservice Readiness Matrix
              </h2>
              <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
                Live probes across all 5 backend services through the API Gateway.
              </p>
            </div>
            <ec-button variant="outline" size="sm" [loading]="probesLoading()" (pressed)="runProbes()">
              <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
              <span>Re-check</span>
            </ec-button>
          </div>

          @if (probesLoading() && probes().length === 0) {
            <div class="space-y-2" aria-busy="true">
              <ec-skeleton variant="rect" width="100%" height="2.25rem" />
              <ec-skeleton variant="rect" width="100%" height="2.25rem" />
            </div>
          } @else {
            <ul class="divide-y divide-[var(--ec-border-subtle)] text-xs">
              @for (p of probes(); track p.key) {
                <li class="flex items-center justify-between gap-3 py-2.5">
                  <div class="min-w-0">
                    <p class="font-semibold text-[var(--ec-text-primary)]">{{ p.name }}</p>
                    <p class="truncate text-[11px] text-[var(--ec-text-muted)]">{{ p.detail }}</p>
                  </div>
                  <div class="flex shrink-0 items-center gap-2">
                    <span class="ec-tabular-nums text-[11px] text-[var(--ec-text-secondary)]">
                      {{ p.latencyMs }} ms
                    </span>
                    <ec-badge [tone]="p.healthy ? 'success' : 'danger'" size="sm">
                      {{ p.healthy ? 'Healthy' : 'Unreachable' }}
                    </ec-badge>
                  </div>
                </li>
              }
            </ul>
          }
        </section>
      </div>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-label="Staff profile"
          class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:p-5"
        >
          <div>
            <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">Staff Profile</h2>
            <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
              Signed in as {{ session.user()?.email || 'staff' }}.
            </p>
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="space-y-3" novalidate>
            @if (profileError(); as err) {
              <ec-alert tone="danger" title="Profile update failed">{{ err }}</ec-alert>
            }

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ec-form-field label="First name">
                <ec-input formControlName="first_name" placeholder="First name" />
              </ec-form-field>
              <ec-form-field label="Last name">
                <ec-input formControlName="last_name" placeholder="Last name" />
              </ec-form-field>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ec-form-field label="Phone">
                <ec-input formControlName="phone" type="tel" placeholder="+855 12 000 000" />
              </ec-form-field>
              <ec-form-field label="Telegram">
                <ec-input formControlName="telegram" placeholder="@handle" />
              </ec-form-field>
            </div>

            <div class="flex justify-end pt-1">
              <ec-button variant="primary" size="sm" type="submit" [loading]="profileSaving()">
                Save profile
              </ec-button>
            </div>
          </form>
        </section>

        <section
          aria-label="Password security"
          class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:p-5"
        >
          <div class="flex items-center gap-2">
            <svg lucideShieldCheck class="size-4 text-[var(--ec-accent-primary)]" aria-hidden="true"></svg>
            <div>
              <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">Password Security</h2>
              <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
                Update your staff password (minimum 8 characters).
              </p>
            </div>
          </div>

          <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="space-y-3" novalidate>
            @if (passwordError(); as err) {
              <ec-alert tone="danger" title="Password change failed">{{ err }}</ec-alert>
            }

            <ec-form-field label="Current password" [required]="true">
              <ec-input formControlName="current_password" type="password" />
            </ec-form-field>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ec-form-field label="New password" [required]="true">
                <ec-input formControlName="new_password" type="password" />
              </ec-form-field>
              <ec-form-field label="Confirm new password" [required]="true">
                <ec-input formControlName="confirm_password" type="password" />
              </ec-form-field>
            </div>

            <div class="flex justify-end pt-1">
              <ec-button variant="primary" size="sm" type="submit" [loading]="passwordSaving()">
                Update password
              </ec-button>
            </div>
          </form>
        </section>
      </div>

      <app-shipping-method-dialog
        [method]="editingShipping()"
        [submitting]="shippingSaving()"
        [submitError]="shippingDialogError()"
        (closed)="closeShippingEdit()"
        (submitted)="saveShippingMethod($event.id, $event.payload)"
      />
    </div>
  `,
})
export class SettingsPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  protected readonly session = inject(AdminSessionService);

  protected readonly formatUsd = formatUsd;

  protected readonly shippingLoading = signal(true);
  protected readonly shippingError = signal<string | null>(null);
  protected readonly shippingMethods = signal<AdminShippingMethodRecord[]>([]);
  protected readonly editingShipping = signal<AdminShippingMethodRecord | null>(null);
  protected readonly shippingSaving = signal(false);
  protected readonly shippingDialogError = signal<string | null>(null);

  protected readonly probesLoading = signal(true);
  protected readonly probes = signal<ServiceReadinessProbe[]>([]);

  protected readonly profileSaving = signal(false);
  protected readonly profileError = signal<string | null>(null);
  protected readonly passwordSaving = signal(false);
  protected readonly passwordError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    first_name: [''],
    last_name: [''],
    phone: [''],
    telegram: [''],
  });

  protected readonly passwordForm = this.fb.nonNullable.group({
    current_password: ['', [Validators.required]],
    new_password: ['', [Validators.required, Validators.minLength(8)]],
    confirm_password: ['', [Validators.required, Validators.minLength(8)]],
  });

  ngOnInit(): void {
    void this.loadShipping();
    void this.loadProfile();
    void this.runProbes();
  }

  protected async loadShipping(): Promise<void> {
    this.shippingLoading.set(true);
    this.shippingError.set(null);
    try {
      const list = await this.api.fetchAdminShippingMethods();
      this.shippingMethods.set(list);
    } catch (err) {
      this.shippingError.set(extractError(err, 'Unable to load Cambodia shipping methods.'));
    } finally {
      this.shippingLoading.set(false);
    }
  }

  protected openShippingEdit(method: AdminShippingMethodRecord): void {
    this.shippingDialogError.set(null);
    this.editingShipping.set(method);
  }

  protected closeShippingEdit(): void {
    if (this.shippingSaving()) return;
    this.editingShipping.set(null);
    this.shippingDialogError.set(null);
  }

  protected async saveShippingMethod(
    id: number,
    payload: AdminShippingMethodPayload,
  ): Promise<void> {
    this.shippingSaving.set(true);
    this.shippingDialogError.set(null);
    try {
      const updated = await this.api.updateAdminShippingMethod(id, payload);
      this.shippingMethods.update((list) => list.map((m) => (m.id === updated.id ? updated : m)));
      this.editingShipping.set(null);
      this.toast.success('Shipping tier updated', `${updated.name} is now ${formatUsd(updated.rateUsd)}.`);
    } catch (err) {
      const msg = extractError(err, 'Unable to save shipping tier.');
      this.shippingDialogError.set(msg);
      this.toast.error('Update failed', msg);
    } finally {
      this.shippingSaving.set(false);
    }
  }

  protected async runProbes(): Promise<void> {
    this.probesLoading.set(true);
    try {
      this.probes.set(await this.api.probeServiceReadiness());
    } finally {
      this.probesLoading.set(false);
    }
  }

  private async loadProfile(): Promise<void> {
    try {
      const me = await this.api.fetchCurrentStaffProfile();
      this.profileForm.patchValue({
        first_name: me.firstName,
        last_name: me.lastName,
        phone: me.phone,
        telegram: me.telegram,
      });
    } catch {
      const cached = this.session.user();
      if (cached) {
        this.profileForm.patchValue({
          first_name: cached.first_name || '',
          last_name: cached.last_name || '',
        });
      }
    }
  }

  protected async saveProfile(): Promise<void> {
    if (this.profileSaving()) return;
    this.profileSaving.set(true);
    this.profileError.set(null);
    try {
      const raw = this.profileForm.getRawValue();
      const updated = await this.api.updateCurrentStaffProfile({
        first_name: raw.first_name.trim(),
        last_name: raw.last_name.trim(),
        phone: raw.phone.trim(),
        telegram: raw.telegram.trim(),
      });
      const current = this.session.user();
      if (current) {
        this.session.updateUser({
          ...current,
          first_name: updated.firstName,
          last_name: updated.lastName,
        });
      }
      this.toast.success('Profile saved', 'Your staff contact details were updated.');
    } catch (err) {
      const msg = extractError(err, 'Unable to update staff profile.');
      this.profileError.set(msg);
      this.toast.error('Profile save failed', msg);
    } finally {
      this.profileSaving.set(false);
    }
  }

  protected async changePassword(): Promise<void> {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid || this.passwordSaving()) return;
    const raw = this.passwordForm.getRawValue();
    if (raw.new_password !== raw.confirm_password) {
      this.passwordError.set('New password and confirmation must match.');
      return;
    }

    this.passwordSaving.set(true);
    this.passwordError.set(null);
    try {
      await this.api.changeStaffPassword(raw);
      this.passwordForm.reset();
      this.toast.success('Password updated', 'Your staff account password was changed.');
    } catch (err) {
      const msg = extractError(err, 'Unable to change password.');
      this.passwordError.set(msg);
      this.toast.error('Password change failed', msg);
    } finally {
      this.passwordSaving.set(false);
    }
  }
}
