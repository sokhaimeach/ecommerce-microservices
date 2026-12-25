import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_ADMIN_AUTH } from '../interceptors/admin-auth.interceptor';
import { AdminSessionService, AdminUser } from './admin-session.service';

interface AdminLoginResponse {
  user: AdminUser;
  tokens?: { access?: string; refresh?: string };
  access?: string;
}

function extractAdminError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      const msg =
        (typeof rec['detail'] === 'string' && rec['detail']) ||
        (typeof rec['error'] === 'string' && rec['error']) ||
        (typeof rec['message'] === 'string' && rec['message']);
      if (msg) return msg;
    }
    if (typeof body === 'string' && body.trim()) return body;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(AdminSessionService);

  private verifiedAccessToken: string | null = null;

  readonly user = this.session.user;
  readonly token = this.session.token;
  readonly isAuthenticated = this.session.isAuthenticated;
  readonly isLoading = signal(false);

  async login(
    email: string,
    password: string,
  ): Promise<{ success: boolean; error?: string }> {
    this.isLoading.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<AdminLoginResponse>(
          `${environment.apiUrl}/auth/admin/login/`,
          { email: email.trim().toLowerCase(), password },
          { context: new HttpContext().set(SKIP_ADMIN_AUTH, true) },
        ),
      );

      const accessToken = data.tokens?.access || data.access || '';
      const refreshToken = data.tokens?.refresh || null;
      if (!accessToken || !data.user?.is_staff) {
        this.verifiedAccessToken = null;
        return { success: false, error: 'Account lacks administrator staff privileges.' };
      }

      this.session.setSession(data.user, accessToken, refreshToken);
      this.verifiedAccessToken = accessToken;
      return { success: true };
    } catch (err) {
      this.verifiedAccessToken = null;
      return {
        success: false,
        error: extractAdminError(err, 'Invalid administrator credentials.'),
      };
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Fail-closed server verification against GET /api/v1/users/me/.
   * Rejects tampered client localStorage sessions or revoked/non-staff tokens.
   */
  async verifyCurrentSession(force = false): Promise<boolean> {
    const accessToken = this.session.token();
    if (!accessToken) {
      this.verifiedAccessToken = null;
      return false;
    }

    if (!force && this.verifiedAccessToken === accessToken && this.session.user()?.is_staff) {
      return true;
    }

    try {
      const profile = await firstValueFrom(
        this.http.get<AdminUser>(`${environment.apiUrl}/users/me/`),
      );
      if (!profile?.is_staff) {
        this.verifiedAccessToken = null;
        this.session.clearSession();
        return false;
      }
      this.session.updateUser(profile);
      this.verifiedAccessToken = this.session.token();
      return true;
    } catch {
      this.verifiedAccessToken = null;
      this.session.clearSession();
      return false;
    }
  }

  async logout(): Promise<void> {
    const refresh = this.session.refreshToken();
    const access = this.session.token();
    this.verifiedAccessToken = null;
    if (access || refresh) {
      await firstValueFrom(
        this.http.post(
          `${environment.apiUrl}/auth/logout/`,
          { refresh: refresh || '' },
          {
            context: new HttpContext().set(SKIP_ADMIN_AUTH, true),
            headers: access ? { Authorization: `Bearer ${access}` } : undefined,
          },
        ),
      ).catch(() => undefined);
    }
    this.session.clearSession();
    await this.router.navigate(['/login']);
  }
}
