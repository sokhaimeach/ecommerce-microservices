import { Injectable, computed, signal } from '@angular/core';
import { getStorageItem, removeStorageItem, setStorageItem } from '../utils/storage';

export interface AdminUser {
  id: number | string;
  email: string;
  username: string;
  first_name?: string;
  last_name?: string;
  is_staff: boolean;
}

export const ADMIN_TOKEN_KEY = 'admin_auth_token';
export const ADMIN_USER_KEY = 'admin_auth_user';

@Injectable({ providedIn: 'root' })
export class AdminSessionService {
  readonly user = signal<AdminUser | null>(getStorageItem<AdminUser | null>(ADMIN_USER_KEY, null));
  readonly token = signal<string | null>(getStorageItem<string | null>(ADMIN_TOKEN_KEY, null));
  readonly isLoaded = signal(true);

  readonly isAuthenticated = computed(
    () => Boolean(this.token()) && Boolean(this.user()?.is_staff),
  );

  setSession(user: AdminUser, token: string): void {
    this.user.set(user);
    this.token.set(token);
    setStorageItem(ADMIN_USER_KEY, user);
    setStorageItem(ADMIN_TOKEN_KEY, token);
  }

  updateUser(user: AdminUser): void {
    this.user.set(user);
    setStorageItem(ADMIN_USER_KEY, user);
  }

  clearSession(): void {
    this.user.set(null);
    this.token.set(null);
    removeStorageItem(ADMIN_USER_KEY);
    removeStorageItem(ADMIN_TOKEN_KEY);
  }
}
