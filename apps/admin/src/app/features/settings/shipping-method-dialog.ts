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
  EcSwitchComponent,
} from '@ec/ui';
import {
  AdminShippingMethodPayload,
  AdminShippingMethodRecord,
} from '../../core/services/admin-api.service';

@Component({
  selector: 'app-shipping-method-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    EcAlertComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSwitchComponent,
  ],
  template: `
    <ec-dialog
      [open]="method() !== null"
      size="sm"
      [title]="'Edit shipping tier' + (method() ? ': ' + method()!.code : '')"
      (closed)="closed.emit()"
    >
      <p class="mb-4 text-xs text-[var(--ec-text-secondary)]">
        Updates apply immediately to Storefront checkout shipping calculations.
      </p>

      <form
        id="shipping-method-form"
        [formGroup]="form"
        (ngSubmit)="onSubmit()"
        class="space-y-4"
        novalidate
      >
        @if (submitError(); as err) {
          <ec-alert tone="danger" title="Could not update shipping tier">
            {{ err }}
          </ec-alert>
        }

        <ec-form-field
          label="Display name"
          [required]="true"
          [error]="isInvalid('name') ? 'Display name is required.' : null"
        >
          <ec-input formControlName="name" [invalid]="isInvalid('name')" />
        </ec-form-field>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field
            label="Rate (USD)"
            [required]="true"
            [error]="isInvalid('rate_usd') ? 'Enter a valid non-negative USD rate.' : null"
          >
            <ec-input
              formControlName="rate_usd"
              type="number"
              placeholder="0.00"
              [invalid]="isInvalid('rate_usd')"
            />
          </ec-form-field>

          <ec-form-field
            label="Estimated delivery"
            [required]="true"
            [error]="isInvalid('estimated_delivery_days') ? 'Delivery window is required.' : null"
          >
            <ec-input
              formControlName="estimated_delivery_days"
              placeholder="1-2 business days"
              [invalid]="isInvalid('estimated_delivery_days')"
            />
          </ec-form-field>
        </div>

        <ec-switch
          formControlName="is_active"
          label="Active at checkout"
          description="Inactive shipping methods are hidden from customers."
        />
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
          Save tier
        </ec-button>
      </div>
    </ec-dialog>
  `,
})
export class ShippingMethodDialogComponent {
  private readonly fb = inject(FormBuilder);

  readonly method = input<AdminShippingMethodRecord | null>(null);
  readonly submitting = input<boolean>(false);
  readonly submitError = input<string | null>(null);

  readonly closed = output<void>();
  readonly submitted = output<{ id: number; payload: AdminShippingMethodPayload }>();

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    rate_usd: ['0.00', [Validators.required, Validators.min(0)]],
    estimated_delivery_days: ['', [Validators.required, Validators.maxLength(60)]],
    is_active: [true],
  });

  constructor() {
    effect(() => {
      const target = this.method();
      if (!target) return;
      this.form.reset({
        name: target.name,
        rate_usd: target.rateUsd.toFixed(2),
        estimated_delivery_days: target.estimatedDeliveryDays,
        is_active: target.isActive,
      });
    });
  }

  protected isInvalid(controlName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || control.dirty);
  }

  protected onSubmit(): void {
    this.form.markAllAsTouched();
    const target = this.method();
    if (!target || this.form.invalid || this.submitting()) return;

    const raw = this.form.getRawValue();
    const parsedRate = Number(raw.rate_usd);
    if (!Number.isFinite(parsedRate) || parsedRate < 0) return;

    this.submitted.emit({
      id: target.id,
      payload: {
        name: raw.name.trim(),
        rate_usd: parsedRate.toFixed(2),
        estimated_delivery_days: raw.estimated_delivery_days.trim(),
        is_active: raw.is_active,
      },
    });
  }
}
