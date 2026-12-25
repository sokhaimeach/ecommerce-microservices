import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcCardComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcTabItem,
  EcTabsComponent,
} from '@ec/ui';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { createGoogleOAuthState } from '../../core/utils/google-oauth-state';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    EcCardComponent,
    EcTabsComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcButtonComponent,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto flex min-h-[75vh] w-full max-w-md flex-col justify-center px-4 py-12">
      <div class="mb-6 text-center">
        <h1
          class="text-ec-ink"
          style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
        >
          {{ activeMode() === 'login' ? 'Member Sign In' : 'Create Account' }}
        </h1>
        <p class="mt-1.5 text-sm text-ec-ink-secondary">
          Access your Cambodia address book, order history, and tax invoices.
        </p>
      </div>

      <ec-card variant="default" padding="lg">
        <ec-tabs
          [tabs]="tabs"
          [activeId]="activeMode()"
          ariaLabel="Authentication mode"
          (activeIdChange)="switchMode($event)"
        />

        @if (errorMessage()) {
          <div class="mt-4">
            <ec-alert tone="danger" title="Authentication failed">
              {{ errorMessage() }}
            </ec-alert>
          </div>
        }

        <form
          [formGroup]="authForm"
          (ngSubmit)="onSubmit()"
          novalidate
          class="mt-5 flex flex-col gap-4"
        >
          @if (activeMode() === 'register') {
            <ec-form-field
              label="Full Name"
              [required]="true"
              [error]="fieldError('name')"
            >
              <ec-input
                formControlName="name"
                autocomplete="name"
                placeholder="Sokha Meas"
              />
            </ec-form-field>
          }

          <ec-form-field
            label="Email Address"
            [required]="true"
            [error]="fieldError('email')"
          >
            <ec-input
              formControlName="email"
              type="email"
              autocomplete="email"
              placeholder="you@example.com"
            />
          </ec-form-field>

          <ec-form-field
            label="Password"
            [hint]="activeMode() === 'register' ? 'Minimum 8 characters.' : ''"
            [required]="true"
            [error]="fieldError('password')"
          >
            <ec-input
              formControlName="password"
              type="password"
              [autocomplete]="activeMode() === 'login' ? 'current-password' : 'new-password'"
              placeholder="Enter password"
            />
          </ec-form-field>

          <ec-button
            type="submit"
            variant="primary"
            size="lg"
            [fullWidth]="true"
            [loading]="submitting()"
          >
            {{ activeMode() === 'login' ? 'Sign In' : 'Create Account' }}
          </ec-button>
        </form>

        <div class="my-5 flex items-center gap-3 text-xs text-ec-ink-secondary">
          <div class="h-px flex-1 bg-ec-border"></div>
          <span>or</span>
          <div class="h-px flex-1 bg-ec-border"></div>
        </div>

        <ec-button
          variant="outline"
          size="md"
          [fullWidth]="true"
          [disabled]="!googleConfigured()"
          (pressed)="onGoogleSignIn()"
        >
          Continue with Google
        </ec-button>
        @if (!googleConfigured()) {
          <p class="mt-2 text-center text-xs text-ec-ink-secondary">
            Google sign-in is not configured for this environment.
          </p>
        }
      </ec-card>
    </div>
  `,
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly tabs: readonly EcTabItem[] = [
    { id: 'login', label: 'Sign In' },
    { id: 'register', label: 'Create Account' },
  ];

  protected readonly activeMode = signal<'login' | 'register'>('login');
  protected readonly submitting = signal<boolean>(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly googleConfigured = computed(
    () => Boolean(environment.googleClientId && environment.googleClientId.trim().length > 0),
  );

  readonly authForm = this.fb.nonNullable.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected switchMode(tabId: string): void {
    const mode = tabId === 'register' ? 'register' : 'login';
    this.activeMode.set(mode);
    this.errorMessage.set(null);

    const nameCtrl = this.authForm.controls.name;
    if (mode === 'register') {
      nameCtrl.setValidators([Validators.required, Validators.minLength(2)]);
    } else {
      nameCtrl.clearValidators();
    }
    nameCtrl.updateValueAndValidity();
  }

  protected fieldError(field: 'name' | 'email' | 'password'): string | null {
    const ctrl = this.authForm.controls[field];
    if (!ctrl.touched && !ctrl.dirty) return null;
    if (ctrl.hasError('required')) return 'This field is required.';
    if (ctrl.hasError('email')) return 'Enter a valid email address.';
    if (ctrl.hasError('minlength')) {
      return field === 'password'
        ? 'Password must be at least 8 characters.'
        : 'Enter your full name.';
    }
    return null;
  }

  protected async onSubmit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      return;
    }

    const { name, email, password } = this.authForm.getRawValue();
    this.submitting.set(true);
    try {
      const res = await this.auth.login(
        email.trim(),
        password,
        this.activeMode() === 'register',
        name.trim() || undefined,
      );
      if (!res.success) {
        this.errorMessage.set(res.message || 'Invalid credentials. Please try again.');
        return;
      }

      await this.cart.mergeGuestCartOnLogin();
      const redirect = this.resolveSafeRedirect();
      void this.router.navigateByUrl(redirect);
    } finally {
      this.submitting.set(false);
    }
  }

  protected onGoogleSignIn(): void {
    if (!this.googleConfigured()) {
      return;
    }
    const state = createGoogleOAuthState(this.resolveSafeRedirect());
    const redirectUri = `${window.location.origin}/auth/callback/google`;
    const params = new URLSearchParams({
      client_id: environment.googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  private resolveSafeRedirect(): string {
    const raw = this.route.snapshot.queryParamMap.get('redirect') ?? '';
    if (raw.startsWith('/') && !raw.startsWith('//')) {
      return raw;
    }
    return '/profile';
  }
}
