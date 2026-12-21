import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService, DEMO_USERS } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-backdrop flex items-center justify-center py-14 px-4 sm:px-6 lg:px-8">
      <div class="w-full max-w-md border border-border bg-paper p-7 sm:p-9 shadow-sm space-y-7">
        <div class="text-center space-y-2">
          <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
            Clothes™ Member Portal
          </span>
          <h1 class="type-display text-3xl font-bold text-ink">
            {{ isSignUp() ? 'Create Your Account' : 'Welcome Back' }}
          </h1>
          <p class="text-xs text-ink-soft">
            Access express Cambodia checkout, saved wishlist, and live courier receipts.
          </p>
        </div>

        <div class="grid grid-cols-2 border border-border bg-canvas p-1" role="tablist">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="!isSignUp()"
            (click)="setMode(false)"
            [class]="
              'py-2 text-xs font-semibold transition-colors cursor-pointer ' +
              (!isSignUp() ? 'bg-paper text-ink shadow-xs' : 'text-ink-soft hover:text-ink')
            "
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="isSignUp()"
            (click)="setMode(true)"
            [class]="
              'py-2 text-xs font-semibold transition-colors cursor-pointer ' +
              (isSignUp() ? 'bg-paper text-ink shadow-xs' : 'text-ink-soft hover:text-ink')
            "
          >
            Create Account
          </button>
        </div>

        <form (ngSubmit)="onSubmit()" novalidate class="space-y-4">
          @if (isSignUp()) {
            <div>
              <label for="login-name" class="block text-xs font-semibold text-ink mb-1">
                Full Name <span class="text-ctrl-red">*</span>
              </label>
              <input
                id="login-name"
                name="name"
                type="text"
                autocomplete="name"
                required
                [ngModel]="fullName()"
                (ngModelChange)="fullName.set($event)"
                (blur)="markTouched('name')"
                [attr.aria-invalid]="nameError() ? 'true' : null"
                aria-describedby="error-login-name"
                placeholder="Sophea Chan"
                class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
              />
              @if (nameError(); as err) {
                <p id="error-login-name" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
              }
            </div>
          }

          <div>
            <label for="login-email" class="block text-xs font-semibold text-ink mb-1">
              Email Address <span class="text-ctrl-red">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              inputmode="email"
              autocomplete="username"
              spellcheck="false"
              required
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
              (blur)="markTouched('email')"
              [attr.aria-invalid]="emailError() ? 'true' : null"
              aria-describedby="error-login-email"
              placeholder="name@example.com"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
            />
            @if (emailError(); as err) {
              <p id="error-login-email" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
            }
          </div>

          <div>
            <label for="login-password" class="block text-xs font-semibold text-ink mb-1">
              Password <span class="text-ctrl-red">*</span>
            </label>
            <p id="hint-login-password" class="text-[11px] text-ink-soft mb-1.5">
              Minimum 6 characters.
            </p>
            <input
              id="login-password"
              name="password"
              type="password"
              [attr.autocomplete]="isSignUp() ? 'new-password' : 'current-password'"
              required
              [ngModel]="password()"
              (ngModelChange)="password.set($event)"
              (blur)="markTouched('password')"
              aria-describedby="hint-login-password error-login-password"
              [attr.aria-invalid]="passwordError() ? 'true' : null"
              placeholder="••••••••"
              class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
            />
            @if (passwordError(); as err) {
              <p id="error-login-password" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
            }
          </div>

          @if (formError(); as err) {
            <div role="alert" class="border border-ctrl-red/40 bg-ctrl-red/5 px-3.5 py-2.5 text-xs font-medium text-ctrl-red">
              {{ err }}
            </div>
          }

          <button
            type="submit"
            [disabled]="isSubmitting()"
            class="type-label w-full h-12 bg-ink text-xs uppercase tracking-widest text-paper hover:bg-ink-soft disabled:opacity-50 cursor-pointer"
          >
            {{ isSubmitting() ? 'Authenticating...' : isSignUp() ? 'Create Account' : 'Sign In' }}
          </button>
        </form>

        <div class="relative flex items-center py-1">
          <div class="flex-grow border-t border-border"></div>
          <span class="mx-3 shrink text-[10px] font-semibold uppercase tracking-widest text-ink-soft">
            Or Continue With
          </span>
          <div class="flex-grow border-t border-border"></div>
        </div>

        <button
          type="button"
          (click)="handleGoogleSignIn()"
          class="flex w-full h-11 items-center justify-center gap-2.5 border border-border bg-paper text-xs font-semibold text-ink hover:border-ink transition-colors cursor-pointer"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        @if (isDevelopment) {
        <div class="border-t border-border pt-4 space-y-2">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-ink-soft text-center">
            Instant Demo Customer Login
          </p>
          <div class="grid grid-cols-2 gap-2">
            @for (demo of demoUsers; track demo.id) {
              <button
                type="button"
                (click)="loginDemo($index)"
                class="border border-border bg-canvas/60 px-3 py-2 text-[11px] font-semibold text-ink hover:border-ink cursor-pointer"
              >
                {{ demo.name }}
              </button>
            }
          </div>
        </div>
        }

        <div class="text-center">
          <a routerLink="/catalog" class="text-xs text-ink-soft hover:text-ink underline">
            Return to Catalog
          </a>
        </div>
      </div>
    </div>
  `,
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly demoUsers = DEMO_USERS;
  protected readonly isDevelopment = !environment.production;

  protected readonly isSignUp = signal(false);
  protected readonly fullName = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly touched = signal<Record<string, boolean>>({});
  protected readonly submitted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected setMode(signUp: boolean): void {
    this.isSignUp.set(signUp);
    this.formError.set(null);
    this.submitted.set(false);
  }

  protected markTouched(field: string): void {
    this.touched.update((prev) => ({ ...prev, [field]: true }));
  }

  protected nameError(): string | null {
    if (!this.isSignUp()) return null;
    if (!this.submitted() && !this.touched()['name']) return null;
    return this.fullName().trim().length < 2 ? 'Please enter your full name.' : null;
  }

  protected emailError(): string | null {
    if (!this.submitted() && !this.touched()['email']) return null;
    const val = this.email().trim();
    if (!val) return 'Email address is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Enter a valid email address.';
    return null;
  }

  protected passwordError(): string | null {
    if (!this.submitted() && !this.touched()['password']) return null;
    return this.password().length < 6 ? 'Password must be at least 6 characters.' : null;
  }

  private getRedirectTarget(): string {
    const r = this.route.snapshot.queryParamMap.get('redirect');
    return r && r.startsWith('/') ? r : '/profile';
  }

  protected async onSubmit(): Promise<void> {
    this.submitted.set(true);
    this.formError.set(null);

    if (this.nameError()) {
      document.getElementById('login-name')?.focus();
      return;
    }
    if (this.emailError()) {
      document.getElementById('login-email')?.focus();
      return;
    }
    if (this.passwordError()) {
      document.getElementById('login-password')?.focus();
      return;
    }

    this.isSubmitting.set(true);
    try {
      await this.auth.login(
        this.email(),
        this.password(),
        this.isSignUp(),
        this.isSignUp() ? this.fullName() : undefined,
      );
      this.toast.show(this.isSignUp() ? 'Account created successfully.' : 'Signed in successfully.');
      await this.router.navigateByUrl(this.getRedirectTarget());
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  protected async handleGoogleSignIn(): Promise<void> {
    const clientId = environment.googleClientId;
    if (clientId) {
      const redirectUri = `${window.location.origin}/auth/callback/google`;
      const state = encodeURIComponent(this.getRedirectTarget());
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'select_account',
        state,
      });
      window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      return;
    }

    await this.auth.loginWithGoogle();
    this.toast.show('Signed in with Google.');
    await this.router.navigateByUrl(this.getRedirectTarget());
  }

  protected async loginDemo(index: number): Promise<void> {
    await this.auth.loginWithDemo(index);
    const demo = DEMO_USERS[index] || DEMO_USERS[0];
    this.toast.show(`Signed in as ${demo.name}.`);
    await this.router.navigateByUrl(this.getRedirectTarget());
  }
}
