import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  InjectionToken,
  PLATFORM_ID,
  Provider,
  computed,
  inject,
  Injectable,
  signal,
} from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface EcThemeConfig {
  storageKey?: string;
  defaultPreference?: ThemePreference;
}

export const DEFAULT_THEME_STORAGE_KEY = 'ec-theme';

export const EC_THEME_CONFIG = new InjectionToken<EcThemeConfig>('EC_THEME_CONFIG');

export function provideEcTheme(config: EcThemeConfig): Provider {
  return {
    provide: EC_THEME_CONFIG,
    useValue: config,
  };
}

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly config = inject(EC_THEME_CONFIG, { optional: true });

  private readonly storageKey = this.config?.storageKey ?? DEFAULT_THEME_STORAGE_KEY;
  private readonly defaultPreference: ThemePreference =
    this.config?.defaultPreference ?? 'light';
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly _systemDark = signal<boolean>(this.readSystemDark());
  private readonly _preference = signal<ThemePreference>(this.readInitialPreference());

  readonly preference = this._preference.asReadonly();
  readonly resolvedTheme = computed<ResolvedTheme>(() => {
    const pref = this._preference();
    if (pref === 'system') {
      return this._systemDark() ? 'dark' : 'light';
    }
    return pref;
  });
  readonly isDark = computed<boolean>(() => this.resolvedTheme() === 'dark');

  constructor() {
    this.applyThemeToDocument(this.resolvedTheme());
    this.attachMediaQueryListener();
  }

  setPreference(preference: ThemePreference): void {
    this._preference.set(preference);
    this.persistPreference(preference);
    this.applyThemeToDocument(this.resolvedTheme());
  }

  toggle(): void {
    this.setPreference(this.resolvedTheme() === 'dark' ? 'light' : 'dark');
  }

  cycle(): void {
    const current = this._preference();
    const next: ThemePreference =
      current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light';
    this.setPreference(next);
  }

  private readInitialPreference(): ThemePreference {
    if (!this.isBrowser) {
      return this.defaultPreference;
    }
    try {
      const stored = this.document.defaultView?.localStorage?.getItem(this.storageKey);
      if (isThemePreference(stored)) {
        return stored;
      }
    } catch {
      // Storage may be unavailable in private browsing or restricted iframes.
    }
    return this.defaultPreference;
  }

  private persistPreference(preference: ThemePreference): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      this.document.defaultView?.localStorage?.setItem(this.storageKey, preference);
    } catch {
      // Ignore storage quota or privacy restrictions.
    }
  }

  private readSystemDark(): boolean {
    if (!this.isBrowser) {
      return false;
    }
    const win = this.document.defaultView;
    if (!win || typeof win.matchMedia !== 'function') {
      return false;
    }
    return win.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private attachMediaQueryListener(): void {
    if (!this.isBrowser) {
      return;
    }
    const win = this.document.defaultView;
    if (!win || typeof win.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = win.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent): void => {
      this._systemDark.set(event.matches);
      if (this._preference() === 'system') {
        this.applyThemeToDocument(this.resolvedTheme());
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(onChange);
      this.destroyRef.onDestroy(() => mediaQuery.removeListener(onChange));
    }
  }

  private applyThemeToDocument(theme: ResolvedTheme): void {
    const root = this.document.documentElement;
    if (!root) {
      return;
    }
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  }
}
