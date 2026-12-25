import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcCardComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcThemeToggleComponent,
  ThemeService,
} from '@ec/ui';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { AdminAuthService } from '../../core/services/admin-auth.service';

@Component({
  selector: 'app-admin-login-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    EcAlertComponent,
    EcButtonComponent,
    EcCardComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcThemeToggleComponent,
    LucideEye,
    LucideEyeOff,
  ],
  template: `
    <div
      class="relative flex min-h-screen flex-col items-center justify-center bg-[var(--ec-bg-canvas)] px-4 py-12 text-[var(--ec-text-primary)]"
    >
      <div class="fixed right-4 top-4 z-10">
        <ec-theme-toggle mode="icon" size="sm" ariaLabel="Toggle workspace theme" />
      </div>

      <main class="w-full max-w-[26rem]">
        <div class="mb-6 flex flex-col items-center text-center">
          <img
            [src]="
              theme.isDark() ? '/brand/logo-admin-lockup.svg' : '/brand/logo-primary-light.svg'
            "
            alt="CLOTHES Operations"
            width="216"
            height="36"
            class="h-9 w-auto"
          />
          <h1 class="mt-4 text-lg font-semibold tracking-tight text-[var(--ec-text-primary)]">
            Operations Console Sign In
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Staff administrator authentication for catalog, inventory, and fulfillment
          </p>
        </div>

        <ec-card padding="lg">
          @if (error(); as err) {
            <div class="mb-5">
              <ec-alert tone="danger" title="Authentication failed">
                {{ err }}
              </ec-alert>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate class="space-y-4">
            <ec-form-field
              label="Staff email"
              [required]="true"
              [error]="emailError()"
            >
              <ec-input
                formControlName="email"
                type="email"
                autocomplete="username"
                placeholder="name@company.com"
                [invalid]="!!emailError()"
              />
            </ec-form-field>

            <ec-form-field
              label="Password"
              [required]="true"
              [error]="passwordError()"
            >
              <div class="relative">
                <ec-input
                  formControlName="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="Enter your password"
                  [invalid]="!!passwordError()"
                />
                <button
                  type="button"
                  (click)="togglePasswordVisibility()"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  [attr.aria-pressed]="showPassword()"
                  class="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ec-text-secondary)] transition hover:bg-[var(--ec-bg-subtle)] hover:text-[var(--ec-text-primary)]"
                >
                  @if (showPassword()) {
                    <svg lucideEyeOff class="size-4" aria-hidden="true"></svg>
                  } @else {
                    <svg lucideEye class="size-4" aria-hidden="true"></svg>
                  }
                </button>
              </div>
            </ec-form-field>

            <div class="pt-2">
              <ec-button
                type="submit"
                variant="primary"
                size="md"
                [fullWidth]="true"
                [loading]="submitting()"
              >
                Sign in to operations console
              </ec-button>
            </div>
          </form>
        </ec-card>

        <p class="mt-6 text-center text-xs text-[var(--ec-text-muted)]">
          Verified staff credentials are required. Sessions are validated with the identity service.
        </p>
      </main>
    </div>
  `,
})
export class AdminLoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly submitted = signal(false);

  protected emailError(): string | null {
    const ctrl = this.form.controls.email;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('required')) return 'Staff email is required.';
    if (ctrl.hasError('email')) return 'Enter a valid email address.';
    return null;
  }

  protected passwordError(): string | null {
    const ctrl = this.form.controls.password;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('required')) return 'Password is required.';
    return null;
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected async onSubmit(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.error.set(null);
    this.submitting.set(true);
    try {
      const result = await this.auth.login(email, password);
      if (result.success) {
        await this.router.navigate(['/']);
      } else {
        this.error.set(result.error || 'Sign in failed. Verify your staff credentials.');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
