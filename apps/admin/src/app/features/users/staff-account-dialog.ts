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
import { AdminStaffCreatePayload } from '../../core/services/admin-api.service';

const ROLE_OPTIONS: EcSelectOption[] = [
  { value: 'staff', label: 'Staff Operator' },
  { value: 'rider', label: 'Delivery Rider' },
];

@Component({
  selector: 'app-staff-account-dialog',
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
      title="Create staff or rider account"
      (closed)="closed.emit()"
    >
      <p class="mb-4 text-xs text-[var(--ec-text-secondary)]">
        Provisions a new account in user-service with immediate RBAC role assignment.
      </p>

      <form
        id="create-staff-form"
        [formGroup]="form"
        (ngSubmit)="onSubmit()"
        class="space-y-4"
        novalidate
      >
        @if (submitError(); as err) {
          <ec-alert tone="danger" title="Could not create account">
            {{ err }}
          </ec-alert>
        }

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field
            label="Email address"
            [required]="true"
            [error]="isInvalid('email') ? 'Valid email address is required.' : null"
          >
            <ec-input
              formControlName="email"
              type="email"
              placeholder="operator@clothes.ec"
              [invalid]="isInvalid('email')"
            />
          </ec-form-field>

          <ec-form-field
            label="Temporary password"
            [required]="true"
            [error]="isInvalid('password') ? 'Minimum 8 characters required.' : null"
          >
            <ec-input
              formControlName="password"
              type="password"
              placeholder="Min. 8 characters"
              [invalid]="isInvalid('password')"
            />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field label="First name">
            <ec-input formControlName="first_name" placeholder="First name" />
          </ec-form-field>

          <ec-form-field label="Last name">
            <ec-input formControlName="last_name" placeholder="Last name" />
          </ec-form-field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ec-form-field label="Phone">
            <ec-input formControlName="phone" type="tel" placeholder="+855 12 000 000" />
          </ec-form-field>

          <ec-form-field label="Role" [required]="true">
            <ec-select formControlName="role" [options]="roleOptions" />
          </ec-form-field>
        </div>

        <div class="space-y-3 border-t border-[var(--ec-border-subtle)] pt-3">
          @if (form.controls.role.value === 'staff') {
            <ec-switch
              formControlName="is_superuser"
              label="Grant superuser privileges"
              description="Allows managing staff accounts, roles, and account deactivation."
            />
          }

          <ec-switch
            formControlName="is_active"
            label="Account active immediately"
            description="Uncheck to stage an account without login access."
          />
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
          Create account
        </ec-button>
      </div>
    </ec-dialog>
  `,
})
export class StaffAccountDialogComponent {
  private readonly fb = inject(FormBuilder);

  readonly open = input<boolean>(false);
  readonly submitting = input<boolean>(false);
  readonly submitError = input<string | null>(null);

  readonly closed = output<void>();
  readonly submitted = output<AdminStaffCreatePayload>();

  protected readonly roleOptions = ROLE_OPTIONS;

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    first_name: [''],
    last_name: [''],
    phone: [''],
    role: ['staff' as 'staff' | 'rider', [Validators.required]],
    is_superuser: [false],
    is_active: [true],
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.form.reset({
        email: '',
        password: '',
        first_name: '',
        last_name: '',
        phone: '',
        role: 'staff',
        is_superuser: false,
        is_active: true,
      });
    });
  }

  protected isInvalid(controlName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || control.dirty);
  }

  protected onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    const raw = this.form.getRawValue();
    this.submitted.emit({
      email: raw.email.trim().toLowerCase(),
      password: raw.password,
      first_name: raw.first_name.trim(),
      last_name: raw.last_name.trim(),
      phone: raw.phone.trim(),
      role: raw.role,
      is_superuser: raw.role === 'staff' ? raw.is_superuser : false,
      is_active: raw.is_active,
    });
  }
}
