import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcDialogComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSwitchComponent,
} from '@ec/ui';
import {
  AdminCourierPayload,
  AdminCourierRecord,
  AdminCourierStatus,
} from '../../core/services/admin-api.service';

const VEHICLE_OPTIONS: EcSelectOption[] = [
  { value: 'Motorbike', label: 'Motorbike' },
  { value: 'TukTuk', label: 'TukTuk' },
  { value: 'Van', label: 'Delivery Van' },
];

const STATUS_OPTIONS: EcSelectOption[] = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ON_DELIVERY', label: 'On Delivery' },
  { value: 'OFF_DUTY', label: 'Off Duty' },
];

@Component({
  selector: 'app-courier-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    EcAlertComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSelectComponent,
    EcSwitchComponent,
  ],
  template: `
    <ec-dialog
      [open]="open()"
      size="md"
      [title]="courier() ? 'Edit courier' : 'Add courier'"
      (closed)="closed.emit()"
    >
      <p class="mb-4 text-xs text-[var(--ec-text-secondary)]">
        {{
          courier()
            ? 'Update fleet details, delivery zone, or linked rider account.'
            : 'Register a persisted courier in order-service for live shipment assignment.'
        }}
      </p>
      <form
        id="courier-form"
        [formGroup]="form"
        (ngSubmit)="onSubmit()"
        class="space-y-4"
        novalidate
      >
        @if (submitError(); as err) {
          <ec-alert tone="danger" title="Could not save courier">
            {{ err }}
          </ec-alert>
        }

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field
            label="Full name"
            [required]="true"
            [error]="fieldError('name', 'Courier name is required.')"
          >
            <ec-input
              formControlName="name"
              placeholder="e.g. Sokha Dara"
              [invalid]="isInvalid('name')"
            />
          </ec-form-field>

          <ec-form-field
            label="Phone number"
            [required]="true"
            [error]="fieldError('phone', 'Cambodia phone number is required.')"
          >
            <ec-input
              formControlName="phone"
              type="tel"
              placeholder="+855 12 345 678"
              [invalid]="isInvalid('phone')"
            />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field label="Vehicle type" [required]="true">
            <ec-select formControlName="vehicle_type" [options]="vehicleOptions" />
          </ec-form-field>

          <ec-form-field label="License plate" hint="Optional vehicle plate">
            <ec-input formControlName="plate_number" placeholder="1AB-9921" />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field label="Delivery zone" [required]="true">
            <ec-input
              formControlName="zone"
              placeholder="Phnom Penh"
              [invalid]="isInvalid('zone')"
            />
          </ec-form-field>

          <ec-form-field label="Availability status" [required]="true">
            <ec-select formControlName="status" [options]="statusOptions" />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
          <ec-form-field
            label="Linked Rider User ID"
            hint="Optional user-service rider ID for GPS updates"
          >
            <ec-input formControlName="user_id" type="number" placeholder="e.g. 42" />
          </ec-form-field>

          <div class="pb-1">
            <ec-switch
              formControlName="is_active"
              label="Active in fleet roster"
              description="Inactive couriers cannot receive new shipment assignments."
            />
          </div>
        </div>
      </form>

      <div ecDialogFooter class="flex items-center justify-end gap-2">
        <ec-button variant="outline" size="sm" [disabled]="submitting()" (pressed)="closed.emit()">
          Cancel
        </ec-button>
        <ec-button
          variant="primary"
          size="sm"
          type="submit"
          [loading]="submitting()"
          (pressed)="onSubmit()"
        >
          {{ courier() ? 'Save changes' : 'Create courier' }}
        </ec-button>
      </div>
    </ec-dialog>
  `,
})
export class CourierFormDialogComponent {
  private readonly fb = inject(FormBuilder);

  readonly open = input<boolean>(false);
  readonly courier = input<AdminCourierRecord | null>(null);
  readonly submitting = input<boolean>(false);
  readonly submitError = input<string | null>(null);

  readonly closed = output<void>();
  readonly submitted = output<AdminCourierPayload>();

  protected readonly vehicleOptions = VEHICLE_OPTIONS;
  protected readonly statusOptions = STATUS_OPTIONS;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    phone: ['', [Validators.required, Validators.maxLength(40)]],
    vehicle_type: ['Motorbike', [Validators.required]],
    plate_number: ['', [Validators.maxLength(40)]],
    zone: ['Phnom Penh', [Validators.required, Validators.maxLength(100)]],
    status: ['AVAILABLE' as AdminCourierStatus, [Validators.required]],
    user_id: [''],
    is_active: [true],
  });

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const target = this.courier();
      if (!isOpen) return;

      if (target) {
        this.form.reset({
          name: target.name,
          phone: target.phone,
          vehicle_type: target.vehicleType || 'Motorbike',
          plate_number: target.plateNumber || '',
          zone: target.zone || 'Phnom Penh',
          status: (target.status as AdminCourierStatus) || 'AVAILABLE',
          user_id: target.userId !== null ? String(target.userId) : '',
          is_active: target.isActive,
        });
      } else {
        this.form.reset({
          name: '',
          phone: '',
          vehicle_type: 'Motorbike',
          plate_number: '',
          zone: 'Phnom Penh',
          status: 'AVAILABLE',
          user_id: '',
          is_active: true,
        });
      }
    });
  }

  protected isInvalid(controlName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || control.dirty);
  }

  protected fieldError(
    controlName: keyof typeof this.form.controls,
    fallback: string,
  ): string | null {
    return this.isInvalid(controlName) ? fallback : null;
  }

  protected onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    const raw = this.form.getRawValue();
    const parsedUserId = raw.user_id.trim() ? Number(raw.user_id.trim()) : null;
    const payload: AdminCourierPayload = {
      name: raw.name.trim(),
      phone: raw.phone.trim(),
      vehicle_type: raw.vehicle_type.trim() || 'Motorbike',
      plate_number: raw.plate_number.trim(),
      zone: raw.zone.trim() || 'Phnom Penh',
      status: raw.status,
      user_id: parsedUserId !== null && Number.isInteger(parsedUserId) && parsedUserId > 0
        ? parsedUserId
        : null,
      is_active: raw.is_active,
    };
    this.submitted.emit(payload);
  }
}
