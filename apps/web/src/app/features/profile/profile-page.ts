import { DatePipe } from '@angular/common';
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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcCardComponent,
  EcCheckboxComponent,
  EcDialogComponent,
  EcEmptyStateComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSkeletonComponent,
  EcTabItem,
  EcTabsComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CAMBODIA_PROVINCES, PHNOM_PENH_KHANS } from '../../core/utils/cambodia-locations';
import {
  cambodiaPhoneValidator,
  cambodiaProvinceValidator,
} from '../../core/validators/cambodia.validators';

type ProfileTab = 'info' | 'addresses' | 'orders' | 'security';

interface AddressRecord {
  readonly id: number;
  readonly label?: string;
  readonly recipient_name: string;
  readonly phone: string;
  readonly city_province: string;
  readonly khan_district?: string;
  readonly sangkat_commune?: string;
  readonly street_address: string;
  readonly landmark?: string;
  readonly is_default?: boolean;
}

interface OrderHistoryRow {
  readonly orderNumber: string;
  readonly createdAt: string;
  readonly status: string;
  readonly paymentStatus: string;
  readonly totalUsd: number;
  readonly totalKhr: number;
  readonly trackingNumber?: string;
  readonly itemCount: number;
}

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    EcTabsComponent,
    EcCardComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSelectComponent,
    EcCheckboxComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcBadgeComponent,
    EcMoneyComponent,
    EcDialogComponent,
    EcAlertComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcPaginationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      <header
        class="flex flex-col justify-between gap-4 border-b border-ec-border pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1
            class="text-ec-ink"
            style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
          >
            Member Account
          </h1>
          <p class="mt-1 text-sm text-ec-ink-secondary">
            {{ profileEmail() || auth.user()?.email }}
          </p>
        </div>

        <ec-button variant="outline" size="sm" (pressed)="signOut()">Sign Out</ec-button>
      </header>

      <div class="mt-6">
        <ec-tabs
          [tabs]="tabs"
          [activeId]="activeTab()"
          ariaLabel="Account sections"
          (activeIdChange)="switchTab($event)"
        />
      </div>

      <div class="mt-8">
        <!-- Tab 1: Personal Info -->
        @if (activeTab() === 'info') {
          <ec-card variant="default" padding="lg" class="max-w-2xl">
            <h2 class="text-base font-semibold text-ec-ink">Personal Information</h2>
            <p class="mt-1 text-xs text-ec-ink-secondary">
              Changes save directly to your account profile.
            </p>

            @if (profileFeedback(); as fb) {
              <div class="mt-4">
                <ec-alert [tone]="fb.tone">{{ fb.message }}</ec-alert>
              </div>
            }

            <form
              [formGroup]="profileForm"
              (ngSubmit)="saveProfile()"
              novalidate
              class="mt-5 flex flex-col gap-4"
            >
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ec-form-field label="First Name" [required]="true">
                  <ec-input formControlName="firstName" autocomplete="given-name" />
                </ec-form-field>
                <ec-form-field label="Last Name" [required]="true">
                  <ec-input formControlName="lastName" autocomplete="family-name" />
                </ec-form-field>
                <ec-form-field
                  label="Cambodia Phone"
                  [error]="profileForm.controls.phone.touched && profileForm.controls.phone.invalid ? 'Enter a valid Cambodia phone number.' : null"
                >
                  <ec-input formControlName="phone" type="tel" placeholder="012 345 678" />
                </ec-form-field>
                <ec-form-field label="Telegram Handle" optionalText="Optional">
                  <ec-input formControlName="telegram" placeholder="@handle" />
                </ec-form-field>
              </div>

              <div class="pt-2">
                <ec-button type="submit" variant="primary" size="md" [loading]="savingProfile()">
                  Save Profile
                </ec-button>
              </div>
            </form>
          </ec-card>
        }

        <!-- Tab 2: Cambodia Address Book -->
        @if (activeTab() === 'addresses') {
          <div class="flex flex-col gap-5">
            <div class="flex items-center justify-between gap-4">
              <div>
                <h2 class="text-base font-semibold text-ec-ink">Cambodia Address Book</h2>
                <p class="text-xs text-ec-ink-secondary">
                  Save home, studio, or provincial delivery addresses for faster checkout.
                </p>
              </div>
              <ec-button variant="primary" size="md" (pressed)="openAddressDialog()">
                Add Address
              </ec-button>
            </div>

            @if (addressesLoading()) {
              <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                <ec-skeleton variant="kpi-card" />
                <ec-skeleton variant="kpi-card" />
              </div>
            } @else if (addresses().length === 0) {
              <ec-empty-state
                title="No saved addresses"
                description="Add a Cambodia delivery address to pre-fill checkout automatically."
              >
                <div ecEmptyAction>
                  <ec-button variant="primary" size="md" (pressed)="openAddressDialog()">
                    Add First Address
                  </ec-button>
                </div>
              </ec-empty-state>
            } @else {
              <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                @for (addr of addresses(); track addr.id) {
                  <ec-card variant="default" padding="md">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="text-sm font-semibold text-ec-ink">
                          {{ addr.recipient_name }}
                        </p>
                        <p class="ec-tabular-nums text-xs text-ec-ink-secondary">
                          {{ addr.phone }}
                        </p>
                      </div>
                      @if (addr.is_default) {
                        <ec-badge tone="accent">Default</ec-badge>
                      }
                    </div>

                    <p class="mt-3 text-xs leading-relaxed text-ec-ink-secondary">
                      {{ addr.street_address }}
                      @if (addr.sangkat_commune) {
                        , {{ addr.sangkat_commune }}
                      }
                      @if (addr.khan_district) {
                        , {{ addr.khan_district }}
                      }
                      , {{ addr.city_province }}
                    </p>

                    <div ecCardFooter class="flex flex-wrap items-center gap-2">
                      @if (!addr.is_default) {
                        <ec-button variant="outline" size="sm" (pressed)="setDefaultAddress(addr)">
                          Set Default
                        </ec-button>
                      }
                      <ec-button variant="ghost" size="sm" (pressed)="openAddressDialog(addr)">
                        Edit
                      </ec-button>
                      <ec-button variant="ghost" size="sm" (pressed)="removeAddress(addr.id)">
                        Delete
                      </ec-button>
                    </div>
                  </ec-card>
                }
              </div>
            }
          </div>
        }

        <!-- Tab 3: Order History -->
        @if (activeTab() === 'orders') {
          <div class="flex flex-col gap-5">
            @if (ordersError()) {
              <ec-alert tone="danger" title="Could not load orders">
                {{ ordersError() }}
                <div ecAlertAction>
                  <ec-button variant="outline" size="sm" (pressed)="loadOrders()">Retry</ec-button>
                </div>
              </ec-alert>
            } @else if (ordersLoading()) {
              <div class="flex flex-col gap-3">
                <ec-skeleton variant="table-row" />
                <ec-skeleton variant="table-row" />
              </div>
            } @else if (orders().length === 0) {
              <ec-empty-state
                title="No orders placed yet"
                description="Your completed orders, tax invoices, and tracking links will appear here."
              >
                <div ecEmptyAction>
                  <a ecButton ecButtonVariant="primary" routerLink="/catalog">Browse Catalog</a>
                </div>
              </ec-empty-state>
            } @else {
              <div class="flex flex-col gap-3">
                @for (order of orders(); track order.orderNumber) {
                  <ec-card variant="default" padding="md">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p class="ec-tabular-nums text-sm font-semibold text-ec-ink">
                          {{ order.orderNumber }}
                        </p>
                        <p class="text-xs text-ec-ink-secondary">
                          {{ order.createdAt | date: 'mediumDate' }} · {{ order.itemCount }} items
                        </p>
                      </div>

                      <div class="flex flex-wrap items-center gap-2">
                        <ec-badge [status]="order.status" [dot]="true" />
                        <ec-badge [status]="order.paymentStatus" />
                      </div>

                      <ec-money
                        [amountUsd]="order.totalUsd"
                        [amountKhr]="order.totalKhr"
                        size="sm"
                      />

                      <div class="flex flex-wrap items-center gap-2">
                        <a
                          ecButton
                          ecButtonVariant="outline"
                          ecButtonSize="sm"
                          [routerLink]="['/invoice', order.orderNumber]"
                        >
                          Tax Invoice
                        </a>
                        @if (order.trackingNumber) {
                          <a
                            ecButton
                            ecButtonVariant="ghost"
                            ecButtonSize="sm"
                            [routerLink]="['/tracking', order.trackingNumber]"
                          >
                            Track
                          </a>
                        }
                      </div>
                    </div>
                  </ec-card>
                }
              </div>

              <ec-pagination
                [page]="ordersPage()"
                [pageSize]="10"
                [totalItems]="ordersTotal()"
                (pageChange)="onOrdersPageChange($event)"
              />
            }
          </div>
        }

        <!-- Tab 4: Security & Password Change -->
        @if (activeTab() === 'security') {
          <ec-card variant="default" padding="lg" class="max-w-xl">
            <h2 class="text-base font-semibold text-ec-ink">Change Password</h2>
            <p class="mt-1 text-xs text-ec-ink-secondary">
              Update your password using your current credentials.
            </p>

            @if (passwordFeedback(); as fb) {
              <div class="mt-4">
                <ec-alert [tone]="fb.tone">{{ fb.message }}</ec-alert>
              </div>
            }

            <form
              [formGroup]="passwordForm"
              (ngSubmit)="submitPasswordChange()"
              novalidate
              class="mt-5 flex flex-col gap-4"
            >
              <ec-form-field label="Current Password" [required]="true">
                <ec-input
                  formControlName="currentPassword"
                  type="password"
                  autocomplete="current-password"
                />
              </ec-form-field>

              <ec-form-field
                label="New Password"
                hint="Minimum 8 characters."
                [required]="true"
              >
                <ec-input
                  formControlName="newPassword"
                  type="password"
                  autocomplete="new-password"
                />
              </ec-form-field>

              <ec-form-field
                label="Confirm New Password"
                [required]="true"
                [error]="passwordMismatch() ? 'Passwords do not match.' : null"
              >
                <ec-input
                  formControlName="confirmPassword"
                  type="password"
                  autocomplete="new-password"
                />
              </ec-form-field>

              <div class="pt-2">
                <ec-button type="submit" variant="primary" size="md" [loading]="savingPassword()">
                  Update Password
                </ec-button>
              </div>
            </form>
          </ec-card>
        }
      </div>

      <!-- Add / Edit Address Dialog -->
      <ec-dialog
        [open]="addressDialogOpen()"
        [title]="editingAddressId() ? 'Edit Address' : 'Add Cambodia Address'"
        size="md"
        (closed)="addressDialogOpen.set(false)"
      >
        <form
          [formGroup]="addressForm"
          (ngSubmit)="saveAddress()"
          novalidate
          class="flex flex-col gap-4"
        >
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ec-form-field label="Recipient Name" [required]="true">
              <ec-input formControlName="recipientName" />
            </ec-form-field>
            <ec-form-field label="Cambodia Phone" [required]="true">
              <ec-input formControlName="phone" type="tel" placeholder="012 345 678" />
            </ec-form-field>
            <ec-form-field label="City / Province" [required]="true">
              <ec-select formControlName="cityProvince" [options]="provinceOptions" />
            </ec-form-field>
            <ec-form-field label="Khan / District">
              <ec-select
                formControlName="khanDistrict"
                placeholder="Select Khan"
                [options]="khanOptions"
              />
            </ec-form-field>
          </div>

          <ec-form-field label="Street Address" [required]="true">
            <ec-input formControlName="streetAddress" placeholder="House #12, Street 315" />
          </ec-form-field>

          <ec-checkbox formControlName="isDefault" label="Set as default delivery address" />

          <div class="flex justify-end gap-2 pt-2">
            <ec-button variant="outline" size="sm" (pressed)="addressDialogOpen.set(false)">
              Cancel
            </ec-button>
            <ec-button type="submit" variant="primary" size="sm" [loading]="savingAddress()">
              Save Address
            </ec-button>
          </div>
        </form>
      </ec-dialog>
    </div>
  `,
})
export class ProfilePageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tabs: readonly EcTabItem[] = [
    { id: 'info', label: 'Personal Info' },
    { id: 'addresses', label: 'Address Book' },
    { id: 'orders', label: 'Order History' },
    { id: 'security', label: 'Security' },
  ];

  protected readonly provinceOptions: readonly EcSelectOption[] = CAMBODIA_PROVINCES.map((p) => ({
    value: p,
    label: p,
  }));
  protected readonly khanOptions: readonly EcSelectOption[] = PHNOM_PENH_KHANS.map((k) => ({
    value: k,
    label: k,
  }));

  protected readonly activeTab = signal<ProfileTab>('info');
  protected readonly profileEmail = signal<string>('');
  protected readonly savingProfile = signal<boolean>(false);
  protected readonly profileFeedback = signal<{ tone: 'success' | 'danger'; message: string } | null>(null);

  protected readonly addresses = signal<readonly AddressRecord[]>([]);
  protected readonly addressesLoading = signal<boolean>(false);
  protected readonly addressDialogOpen = signal<boolean>(false);
  protected readonly editingAddressId = signal<number | null>(null);
  protected readonly savingAddress = signal<boolean>(false);

  protected readonly orders = signal<readonly OrderHistoryRow[]>([]);
  protected readonly ordersTotal = signal<number>(0);
  protected readonly ordersPage = signal<number>(1);
  protected readonly ordersLoading = signal<boolean>(false);
  protected readonly ordersError = signal<string | null>(null);

  protected readonly savingPassword = signal<boolean>(false);
  protected readonly passwordFeedback = signal<{ tone: 'success' | 'danger'; message: string } | null>(null);

  readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    phone: ['', [cambodiaPhoneValidator()]],
    telegram: [''],
  });

  readonly addressForm = this.fb.nonNullable.group({
    recipientName: ['', [Validators.required]],
    phone: ['', [Validators.required, cambodiaPhoneValidator()]],
    cityProvince: ['Phnom Penh', [Validators.required, cambodiaProvinceValidator()]],
    khanDistrict: ['Toul Kork'],
    streetAddress: ['', [Validators.required]],
    isDefault: [false],
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  protected readonly passwordMismatch = computed(() => {
    const { newPassword, confirmPassword } = this.passwordForm.getRawValue();
    return Boolean(confirmPassword && newPassword !== confirmPassword);
  });

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const tab = params.get('tab');
        if (tab === 'info' || tab === 'addresses' || tab === 'orders' || tab === 'security') {
          this.activeTab.set(tab);
        }
      });

    void this.loadProfile();
    void this.loadAddresses();
    void this.loadOrders();
  }

  protected switchTab(tabId: string): void {
    const next = (tabId as ProfileTab) || 'info';
    this.activeTab.set(next);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: next },
      queryParamsHandling: 'merge',
    });
  }

  protected async saveProfile(): Promise<void> {
    this.profileFeedback.set(null);
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const v = this.profileForm.getRawValue();
    this.savingProfile.set(true);
    try {
      await this.api.updateCurrentUserProfile({
        first_name: v.firstName,
        last_name: v.lastName,
        phone: v.phone,
        telegram: v.telegram,
      });
      this.profileFeedback.set({ tone: 'success', message: 'Profile updated successfully.' });
    } catch {
      this.profileFeedback.set({ tone: 'danger', message: 'Could not update profile.' });
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected openAddressDialog(existing?: AddressRecord): void {
    if (existing) {
      this.editingAddressId.set(existing.id);
      this.addressForm.setValue({
        recipientName: existing.recipient_name,
        phone: existing.phone,
        cityProvince: existing.city_province,
        khanDistrict: existing.khan_district || '',
        streetAddress: existing.street_address,
        isDefault: Boolean(existing.is_default),
      });
    } else {
      this.editingAddressId.set(null);
      this.addressForm.reset({
        recipientName: '',
        phone: '',
        cityProvince: 'Phnom Penh',
        khanDistrict: 'Toul Kork',
        streetAddress: '',
        isDefault: this.addresses().length === 0,
      });
    }
    this.addressDialogOpen.set(true);
  }

  protected async saveAddress(): Promise<void> {
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }
    const v = this.addressForm.getRawValue();
    const payload = {
      recipient_name: v.recipientName,
      phone: v.phone,
      city_province: v.cityProvince,
      khan_district: v.khanDistrict,
      street_address: v.streetAddress,
      is_default: v.isDefault,
    };
    this.savingAddress.set(true);
    try {
      const editId = this.editingAddressId();
      if (editId) {
        await this.api.updateAddress(editId, payload);
      } else {
        await this.api.createAddress(payload);
      }
      this.addressDialogOpen.set(false);
      await this.loadAddresses();
    } finally {
      this.savingAddress.set(false);
    }
  }

  protected async setDefaultAddress(addr: AddressRecord): Promise<void> {
    await this.api.updateAddress(addr.id, { is_default: true });
    await this.loadAddresses();
  }

  protected async removeAddress(id: number): Promise<void> {
    await this.api.deleteAddress(id);
    await this.loadAddresses();
  }

  protected onOrdersPageChange(page: number): void {
    this.ordersPage.set(page);
    void this.loadOrders();
  }

  protected async loadOrders(): Promise<void> {
    this.ordersLoading.set(true);
    this.ordersError.set(null);
    try {
      const res = await this.api.fetchCustomerOrders(this.ordersPage(), 10);
      this.orders.set(res.items);
      this.ordersTotal.set(res.total);
    } catch {
      this.ordersError.set('Unable to load order history right now.');
    } finally {
      this.ordersLoading.set(false);
    }
  }

  protected async submitPasswordChange(): Promise<void> {
    this.passwordFeedback.set(null);
    const v = this.passwordForm.getRawValue();
    if (this.passwordForm.invalid || v.newPassword !== v.confirmPassword) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    try {
      await this.api.changePassword({
        current_password: v.currentPassword,
        new_password: v.newPassword,
      });
      this.passwordForm.reset();
      this.passwordFeedback.set({ tone: 'success', message: 'Password updated successfully.' });
    } catch {
      this.passwordFeedback.set({
        tone: 'danger',
        message: 'Could not update password. Verify your current password and try again.',
      });
    } finally {
      this.savingPassword.set(false);
    }
  }

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  private async loadProfile(): Promise<void> {
    try {
      const me = await this.api.fetchCurrentUserProfile();
      this.profileEmail.set(me.email);
      this.profileForm.patchValue({
        firstName: me.first_name || '',
        lastName: me.last_name || '',
        phone: me.phone || '',
        telegram: me.telegram || '',
      });
    } catch {
      // Fall back cleanly if profile endpoint is unavailable.
    }
  }

  private async loadAddresses(): Promise<void> {
    this.addressesLoading.set(true);
    try {
      const list = await this.api.fetchSavedAddresses();
      this.addresses.set(list);
    } finally {
      this.addressesLoading.set(false);
    }
  }
}
