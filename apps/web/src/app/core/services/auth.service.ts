import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { User } from '@ec/types';
import { environment } from '../../../environments/environment';
import { SKIP_AUTH } from '../interceptors/auth.interceptor';
import { SessionService } from './session.service';

export const DEMO_USERS: User[] = [
  {
    id: '10',
    name: 'Sophea Chan',
    email: 'sophea.chan@gmail.com',
    phone: '012889977',
    telegram: '@sopheachan',
    address: {
      cityProvince: 'Phnom Penh',
      khanDistrict: 'Chamkarmon',
      sangkatCommune: 'Boeung Keng Kang 1 (BKK1)',
      streetAddress: 'House #42, Street 310',
      landmark: 'Near Brown Coffee BKK57',
      country: 'Cambodia',
    },
  },
  {
    id: '11',
    name: 'Vireak Roth',
    email: 'vireak.roth@outlook.com',
    phone: '098554433',
    telegram: '@vireak_sr',
    address: {
      cityProvince: 'Siem Reap',
      khanDistrict: 'Krong Siem Reap',
      sangkatCommune: 'Sala Kamreuk',
      streetAddress: 'St. 07, Wat Bo Village',
      landmark: 'Behind Wat Bo Temple',
      country: 'Cambodia',
    },
  },
];

interface AuthResponsePayload {
  tokens?: { access?: string; refresh?: string };
  access?: string;
  user?: {
    id?: number | string;
    first_name?: string;
    last_name?: string;
    username?: string;
    email?: string;
    phone?: string;
    telegram?: string;
    addresses?: Array<{
      phone?: string;
      telegram?: string;
      city_province?: string;
      khan_district?: string;
      sangkat_commune?: string;
      street_address?: string;
      landmark?: string;
    }>;
  };
}

function extractHttpError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      const firstEmail = Array.isArray(record['email']) ? record['email'][0] : null;
      const firstPwd = Array.isArray(record['password']) ? record['password'][0] : null;
      const firstUsr = Array.isArray(record['username']) ? record['username'][0] : null;
      const msg =
        (typeof record['error'] === 'string' && record['error']) ||
        (typeof record['detail'] === 'string' && record['detail']) ||
        (typeof record['message'] === 'string' && record['message']) ||
        (typeof firstEmail === 'string' && firstEmail) ||
        (typeof firstPwd === 'string' && firstPwd) ||
        (typeof firstUsr === 'string' && firstUsr);
      if (msg) return msg;
    }
    if (typeof body === 'string' && body.trim()) return body;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);

  readonly user = this.session.user;
  readonly token = this.session.token;
  readonly isLoaded = this.session.isLoaded;
  readonly isAuthenticated = this.session.isAuthenticated;

  async login(
    email: string,
    password = 'Password123!',
    isSignUp = false,
    name?: string,
  ): Promise<{ success: boolean; message?: string }> {
    const endpoint = isSignUp
      ? `${environment.apiUrl}/auth/register/`
      : `${environment.apiUrl}/auth/login/`;
    const username = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_');
    const names = (name || username).split(' ');
    const firstName = names[0] || username;
    const lastName = names.slice(1).join(' ') || 'Customer';

    const payload = isSignUp
      ? {
          username,
          email: email.trim().toLowerCase(),
          password,
          first_name: firstName,
          last_name: lastName,
        }
      : { email: email.trim().toLowerCase(), password };

    try {
      const data = await firstValueFrom(
        this.http.post<AuthResponsePayload>(endpoint, payload, {
          context: new HttpContext().set(SKIP_AUTH, true),
        }),
      );

      const accessToken = data.tokens?.access || data.access || '';
      const refreshToken = data.tokens?.refresh || null;
      const rawUser = data.user || {};
      const defaultAddr = rawUser.addresses?.[0] || {};

      const targetUser: User = {
        id: String(rawUser.id || `usr-${Date.now()}`),
        name:
          name?.trim() ||
          `${rawUser.first_name || ''} ${rawUser.last_name || ''}`.trim() ||
          rawUser.username ||
          'Customer',
        email: rawUser.email || email,
        phone: rawUser.phone || defaultAddr.phone || '',
        telegram: rawUser.telegram || defaultAddr.telegram || '',
        address: {
          cityProvince: defaultAddr.city_province || 'Phnom Penh',
          khanDistrict: defaultAddr.khan_district || '',
          sangkatCommune: defaultAddr.sangkat_commune || '',
          streetAddress: defaultAddr.street_address || '',
          landmark: defaultAddr.landmark || '',
          country: 'Cambodia',
        },
      };

      this.session.setSession(targetUser, accessToken, refreshToken);
      return { success: true };
    } catch (err: unknown) {
      throw new Error(extractHttpError(err, 'Authentication failed.'));
    }
  }

  async loginWithGoogle(googlePayload?: {
    code?: string;
    redirect_uri?: string;
    id_token?: string;
    email?: string;
    name?: string;
    avatar?: string;
  }): Promise<{ success: boolean; message?: string }> {
    const payload: Record<string, string> = {};
    if (googlePayload?.code) payload['code'] = googlePayload.code;
    if (googlePayload?.redirect_uri) payload['redirect_uri'] = googlePayload.redirect_uri;
    if (googlePayload?.id_token) payload['id_token'] = googlePayload.id_token;
    if (googlePayload?.email) payload['email'] = googlePayload.email.trim().toLowerCase();
    if (googlePayload?.name) payload['name'] = googlePayload.name.trim();

    try {
      const data = await firstValueFrom(
        this.http.post<AuthResponsePayload>(`${environment.apiUrl}/auth/google/`, payload, {
          context: new HttpContext().set(SKIP_AUTH, true),
        }),
      );

      const accessToken = data.tokens?.access || data.access || '';
      const refreshToken = data.tokens?.refresh || null;
      const rawUser = data.user || {};
      const defaultAddr = rawUser.addresses?.[0] || {};

      const targetUser: User = {
        id: String(rawUser.id || `google-${Date.now()}`),
        name:
          rawUser.first_name || rawUser.last_name
            ? `${rawUser.first_name || ''} ${rawUser.last_name || ''}`.trim()
            : payload['name'] || 'Google User',
        email: rawUser.email || payload['email'] || 'google.user@gmail.com',
        phone: rawUser.phone || defaultAddr.phone || '',
        telegram: rawUser.telegram || defaultAddr.telegram || '',
        address: {
          cityProvince: defaultAddr.city_province || 'Phnom Penh',
          khanDistrict: defaultAddr.khan_district || 'Chamkarmon',
          sangkatCommune: defaultAddr.sangkat_commune || 'Boeung Keng Kang 1',
          streetAddress: defaultAddr.street_address || 'Preah Norodom Blvd',
          landmark: defaultAddr.landmark || '',
          country: 'Cambodia',
        },
      };

      this.session.setSession(targetUser, accessToken, refreshToken);
      return { success: true };
    } catch (err: unknown) {
      if (googlePayload?.code || googlePayload?.id_token) {
        throw new Error(extractHttpError(err, 'Google authentication failed on server.'));
      }

      if (environment.production || !environment.enableOfflineFixtures) {
        throw new Error(extractHttpError(err, 'Google authentication is currently unavailable.'));
      }

      const fallbackUser: User = {
        id: `google-user-${Date.now()}`,
        name: payload['name'] || 'Alex Morgan',
        email: payload['email'] || 'alex.morgan@gmail.com',
        phone: '012334455',
        telegram: '@alex_pp',
        address: {
          cityProvince: 'Phnom Penh',
          khanDistrict: 'Chamkarmon',
          sangkatCommune: 'Boeung Keng Kang 1 (BKK1)',
          streetAddress: 'Preah Norodom Blvd, Building #18',
          landmark: 'Near Independence Monument',
          country: 'Cambodia',
        },
      };
      const mockToken = `mock-google-jwt-${Date.now()}`;
      this.session.setSession(fallbackUser, mockToken);
      return { success: true, message: 'Logged in via Google' };
    }
  }

  async loginWithDemo(demoIndex = 0): Promise<void> {
    const target = DEMO_USERS[demoIndex] || DEMO_USERS[0];
    try {
      await this.login(target.email, 'Password123!', false, target.name);
    } catch {
      this.session.setSession(target, '');
    }
  }

  logout(): void {
    const refresh = this.session.refreshToken();
    const access = this.session.token();
    if (access || refresh) {
      void firstValueFrom(
        this.http.post(
          `${environment.apiUrl}/auth/logout/`,
          { refresh: refresh || '' },
          {
            context: new HttpContext().set(SKIP_AUTH, true),
            headers: access ? { Authorization: `Bearer ${access}` } : undefined,
          },
        ),
      ).catch(() => undefined);
    }
    this.session.clearSession();
  }

  updateUser(updatedFields: Partial<User>): void {
    this.session.updateUser(updatedFields);
  }
}
