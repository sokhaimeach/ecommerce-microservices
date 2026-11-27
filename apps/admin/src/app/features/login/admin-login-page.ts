import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideAlertCircle,
  LucideArrowRight,
  LucideLock,
  LucideMail,
  LucideShieldCheck,
} from '@lucide/angular';
import { AdminAuthService } from '../../core/services/admin-auth.service';

@Component({
  selector: 'app-admin-login-page',
  standalone: true,
  imports: [
    FormsModule,
    LucideShieldCheck,
    LucideLock,
    LucideMail,
    LucideAlertCircle,
    LucideArrowRight,
  ],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-900 px-4 py-12">
      <div class="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-950/80 p-8 shadow-2xl backdrop-blur-xl">
        <div class="flex flex-col items-center text-center">
          <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-lg shadow-amber-900/40">
            <svg lucideShieldCheck class="h-6 w-6" aria-hidden="true"></svg>
          </div>
          <h1 class="mt-4 text-xl font-semibold tracking-tight text-white">
            Clothes EC Console
          </h1>
          <p class="mt-1 text-xs text-slate-400">
            Authorized administrator access for inventory &amp; orders
          </p>
        </div>

        @if (error(); as err) {
          <div
            role="alert"
            class="mt-6 flex items-start gap-2.5 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300"
          >
            <svg lucideAlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true"></svg>
            <span>{{ err }}</span>
          </div>
        }

        <form (ngSubmit)="onSubmit()" novalidate class="mt-6 space-y-4">
          <div>
            <label for="admin-login-email" class="block text-xs font-medium text-slate-300">
              Admin Email
            </label>
            <div class="relative mt-1.5">
              <svg
                lucideMail
                class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500"
                aria-hidden="true"
              ></svg>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                inputmode="email"
                autocomplete="username"
                spellcheck="false"
                required
                [(ngModel)]="email"
                placeholder="admin@clothes.ec"
                class="w-full rounded-lg border border-slate-800 bg-slate-900/90 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label for="admin-login-password" class="block text-xs font-medium text-slate-300">
              Password
            </label>
            <div class="relative mt-1.5">
              <svg
                lucideLock
                class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500"
                aria-hidden="true"
              ></svg>
              <input
                id="admin-login-password"
                name="password"
                type="password"
                autocomplete="current-password"
                required
                [(ngModel)]="password"
                placeholder="••••••••••••"
                class="w-full rounded-lg border border-slate-800 bg-slate-900/90 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="group relative mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-amber-500 disabled:opacity-50 cursor-pointer"
          >
            @if (submitting()) {
              <span class="flex items-center gap-2">
                <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                <span>Signing in...</span>
              </span>
            } @else {
              <span>Sign in to Console</span>
              <svg
                lucideArrowRight
                class="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              ></svg>
            }
          </button>
        </form>

        <div class="mt-8 border-t border-slate-900 pt-4 text-center">
          <p class="text-[11px] text-slate-500">
            Clothes EC Monorepo • Angular 21 Operations Suite
          </p>
        </div>
      </div>
    </div>
  `,
})
export class AdminLoginPageComponent {
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);

  protected email = 'admin@clothes.ec';
  protected password = 'AdminPassword123!';
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);

  protected async onSubmit(): Promise<void> {
    if (!this.email.trim()) {
      this.error.set('Administrator email is required.');
      document.getElementById('admin-login-email')?.focus();
      return;
    }
    if (!this.password) {
      this.error.set('Password is required.');
      document.getElementById('admin-login-password')?.focus();
      return;
    }

    this.error.set(null);
    this.submitting.set(true);
    try {
      const result = await this.auth.login(this.email, this.password);
      if (result.success) {
        await this.router.navigate(['/']);
      } else {
        this.error.set(result.error || 'Login failed. Please check your credentials.');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
