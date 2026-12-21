import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-security-tab',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="border border-border bg-paper p-6 sm:p-8 shadow-xs space-y-6">
      <div class="border-b border-border pb-4">
        <h2 class="type-display text-xl font-bold text-ink">Account Security</h2>
        <p class="mt-1 text-xs text-ink-soft">
          Review your active browser session. Password changes become available when the account service exposes that operation.
        </p>
      </div>

      <form class="space-y-4 max-w-md" aria-describedby="password-api-notice">
        <div id="password-api-notice" class="border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
          Password updates are currently read-only in this frontend. No unsupported backend endpoint will be called.
        </div>
        <div>
          <label for="sec-current" class="block text-xs font-semibold text-ink mb-1">
            Current Password
          </label>
          <input
            id="sec-current"
            name="currentPassword"
            type="password"
            autocomplete="current-password"
            [ngModel]="currentPwd()"
            (ngModelChange)="currentPwd.set($event)"
            disabled
            class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
          />
        </div>

        <div>
          <label for="sec-new" class="block text-xs font-semibold text-ink mb-1">
            New Password
          </label>
          <p id="hint-sec-new" class="text-[11px] text-ink-soft mb-1.5">
            Minimum 8 characters recommended.
          </p>
          <input
            id="sec-new"
            name="newPassword"
            type="password"
            autocomplete="new-password"
            aria-describedby="hint-sec-new"
            [ngModel]="newPwd()"
            (ngModelChange)="newPwd.set($event)"
            disabled
            class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          disabled
          class="type-label bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper opacity-40 cursor-not-allowed"
        >
          Update Password
        </button>
      </form>

      <div class="border-t border-border pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-ink">Active Session</h3>
          <p class="text-xs text-ink-soft mt-0.5">
            Signed in as {{ auth.user()?.email || 'Member' }}.
          </p>
        </div>

        <button
          type="button"
          (click)="signOut()"
          class="type-label border border-ctrl-red/50 bg-paper px-5 py-2.5 text-xs uppercase tracking-wider text-ctrl-red hover:bg-ctrl-red hover:text-paper transition-colors cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  `,
})
export class SecurityTabComponent {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly currentPwd = signal('');
  protected readonly newPwd = signal('');

  protected async signOut(): Promise<void> {
    this.auth.logout();
    this.toast.show('Signed out.');
    await this.router.navigate(['/']);
  }
}
