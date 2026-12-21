import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { consumeAndValidateGoogleOAuthState } from '../../core/utils/google-oauth-state';

@Component({
  selector: 'app-google-callback-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-screen bg-backdrop flex items-center justify-center px-4 py-20">
      <div class="w-full max-w-md border border-border bg-paper p-8 text-center shadow-sm space-y-4">
        @if (errorMsg(); as err) {
          <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
            Google Authentication Error
          </span>
          <h1 class="type-display text-2xl font-bold text-ink">Unable to Complete Sign-In</h1>
          <p class="text-xs text-ink-soft leading-relaxed">{{ err }}</p>
          <div class="pt-4">
            <a
              routerLink="/login"
              class="type-label inline-flex bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft"
            >
              Back to Sign In
            </a>
          </div>
        } @else {
          <div class="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-ink border-t-transparent"></div>
          <h1 class="type-display text-xl font-bold text-ink">Verifying Google Session...</h1>
          <p class="text-xs text-ink-soft">
            Connecting your Google account with Clothes™ securely.
          </p>
        }
      </div>
    </div>
  `,
})
export class GoogleCallbackPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly errorMsg = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    const error = qp.get('error');
    const code = qp.get('code');
    const state = qp.get('state');

    if (error) {
      this.errorMsg.set(`Google returned error: ${error}`);
      return;
    }

    if (!code) {
      this.errorMsg.set('Missing authorization code from Google.');
      return;
    }

    const stateCheck = consumeAndValidateGoogleOAuthState(state);
    if (!stateCheck.valid) {
      this.errorMsg.set(stateCheck.error);
      return;
    }

    try {
      await this.auth.loginWithGoogle({
        code,
        redirect_uri: `${window.location.origin}/auth/callback/google`,
      });
      this.toast.show('Google sign-in successful.');
      await this.router.navigateByUrl(stateCheck.redirectTarget);
    } catch (err) {
      this.errorMsg.set(err instanceof Error ? err.message : 'Failed to exchange Google token.');
    }
  }
}
