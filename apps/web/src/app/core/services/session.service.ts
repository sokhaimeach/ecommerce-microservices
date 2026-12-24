import { Injectable, computed, signal } from '@angular/core';
import { User, decodeJwtPayload, isJwtExpired } from '@ec/types';
import { getStorageItem, removeStorageItem, setStorageItem } from '../utils/storage';

export const AUTH_USER_KEY = 'clothes_auth_user';
export const AUTH_TOKEN_KEY = 'clothes_auth_token';
export const AUTH_REFRESH_TOKEN_KEY = 'clothes_refresh_token';

@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly user = signal<User | null>(getStorageItem<User | null>(AUTH_USER_KEY, null));
  readonly token = signal<string | null>(getStorageItem<string | null>(AUTH_TOKEN_KEY, null));
  readonly refreshToken = signal<string | null>(
    getStorageItem<string | null>(AUTH_REFRESH_TOKEN_KEY, null),
  );
  readonly isLoaded = signal(true);

  readonly isAuthenticated = computed(() => {
    const user = this.user();
    const access = this.token();
    if (!user) return false;
    if (!access) return false;
    // If token is a real 3-part JWT, enforce expiry unless a valid refresh token can renew it
    if (decodeJwtPayload(access) !== null && isJwtExpired(access, 0)) {
      return this.hasValidRefreshToken();
    }
    return true;
  });

  setSession(user: User, token: string, refreshToken?: string | null): void {
    this.user.set(user);
    this.token.set(token);
    setStorageItem(AUTH_USER_KEY, user);
    setStorageItem(AUTH_TOKEN_KEY, token);
    if (refreshToken !== undefined) {
      this.refreshToken.set(refreshToken);
      if (refreshToken) {
        setStorageItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
      } else {
        removeStorageItem(AUTH_REFRESH_TOKEN_KEY);
      }
    }
  }

  setTokens(accessToken: string, refreshToken?: string | null): void {
    this.token.set(accessToken);
    setStorageItem(AUTH_TOKEN_KEY, accessToken);
    if (refreshToken !== undefined) {
      this.refreshToken.set(refreshToken);
      if (refreshToken) {
        setStorageItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
      } else {
        removeStorageItem(AUTH_REFRESH_TOKEN_KEY);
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

  updateUser(updatedFields: Partial<User>): void {
    const current = this.user();
    if (!current) return;
    const nextUser = { ...current, ...updatedFields };
    this.user.set(nextUser);
    setStorageItem(AUTH_USER_KEY, nextUser);
  }

  clearSession(): void {
    this.user.set(null);
    this.token.set(null);
    this.refreshToken.set(null);
    removeStorageItem(AUTH_USER_KEY);
    removeStorageItem(AUTH_TOKEN_KEY);
    removeStorageItem(AUTH_REFRESH_TOKEN_KEY);
  }
}
