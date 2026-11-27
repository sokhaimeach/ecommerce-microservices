import { Injectable, computed, signal } from '@angular/core';
import { User } from '@ec/types';
import { getStorageItem, removeStorageItem, setStorageItem } from '../utils/storage';

const AUTH_USER_KEY = 'clothes_auth_user';
const AUTH_TOKEN_KEY = 'clothes_auth_token';

@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly user = signal<User | null>(getStorageItem<User | null>(AUTH_USER_KEY, null));
  readonly token = signal<string | null>(getStorageItem<string | null>(AUTH_TOKEN_KEY, null));
  readonly isLoaded = signal(true);
  readonly isAuthenticated = computed(() => Boolean(this.user()));

  setSession(user: User, token: string): void {
    this.user.set(user);
    this.token.set(token);
    setStorageItem(AUTH_USER_KEY, user);
    setStorageItem(AUTH_TOKEN_KEY, token);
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
    removeStorageItem(AUTH_USER_KEY);
    removeStorageItem(AUTH_TOKEN_KEY);
  }
}
