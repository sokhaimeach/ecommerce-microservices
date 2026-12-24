import { Injectable, computed, signal } from '@angular/core';
import { decodeJwtPayload, isJwtExpired } from '@ec/types';
import { getStorageItem, removeStorageItem, setStorageItem } from '../utils/storage';

export interface AdminUser {
  id: number | string;
  email: string;
  username: string;
  first_name?: string;
  last_name?: string;
  role?: string;
  is_staff: boolean;
  is_superuser?: boolean;
}

export const ADMIN_TOKEN_KEY = 'admin_auth_token';
export const ADMIN_REFRESH_TOKEN_KEY = 'admin_refresh_token';
export const ADMIN_USER_KEY = 'admin_auth_user';

@Injectable({ providedIn: 'root' })
export class AdminSessionService {
  readonly user = signal<AdminUser | null>(getStorageItem<AdminUser | null>(ADMIN_USER_KEY, null));
  readonly token = signal<string | null>(getStorageItem<string | null>(ADMIN_TOKEN_KEY, null));
  readonly refreshToken = signal<string | null>(
    getStorageItem<string | null>(ADMIN_REFRESH_TOKEN_KEY, null),
  );
  readonly isLoaded = signal(true);

  readonly isAuthenticated = computed(() => {
    const access = this.token();
    const user = this.user();
    if (!access || !user?.is_staff) return false;
    if (decodeJwtPayload(access) !== null && isJwtExpired(access, 0)) {
      return this.hasValidRefreshToken();
    }
    return true;
  });

  setSession(user: AdminUser, token: string, refreshToken?: string | null): void {
    this.user.set(user);
    this.token.set(token);
    setStorageItem(ADMIN_USER_KEY, user);
    setStorageItem(ADMIN_TOKEN_KEY, token);
    if (refreshToken !== undefined) {
      this.refreshToken.set(refreshToken);
      if (refreshToken) {
        setStorageItem(ADMIN_REFRESH_TOKEN_KEY, refreshToken);
      } else {
        removeStorageItem(ADMIN_REFRESH_TOKEN_KEY);
      }
    }
  }

  setTokens(accessToken: string, refreshToken?: string | null): void {
    this.token.set(accessToken);
    setStorageItem(ADMIN_TOKEN_KEY, accessToken);
    if (refreshToken !== undefined) {
      this.refreshToken.set(refreshToken);
      if (refreshToken) {
        setStorageItem(ADMIN_REFRESH_TOKEN_KEY, refreshToken);
      } else {
        removeStorageItem(ADMIN_REFRESH_TOKEN_KEY);
      }
    }
  }

  isAccessTokenExpired(leewaySeconds = 30): boolean {
    const access = this.token();
    if (!access) return true;
    return isJwtExpired(access, leewaySeconds);
  }

  hasValidRefreshToken(): boolean {
    const refresh = this.refreshToken();
    if (!refresh) return false;
    if (decodeJwtPayload(refresh) !== null) {
      return !isJwtExpired(refresh, 5);
    }
    return true;
  }

  updateUser(user: AdminUser): void {
    this.user.set(user);
    setStorageItem(ADMIN_USER_KEY, user);
  }

  clearSession(): void {
    this.user.set(null);
    this.token.set(null);
    this.refreshToken.set(null);
    removeStorageItem(ADMIN_USER_KEY);
    removeStorageItem(ADMIN_TOKEN_KEY);
    removeStorageItem(ADMIN_REFRESH_TOKEN_KEY);
  }
}
