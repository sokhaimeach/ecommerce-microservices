import { TestBed } from '@angular/core/testing';
import { DEFAULT_THEME_STORAGE_KEY, provideEcTheme, ThemeService } from '@ec/ui';

describe('Admin @ec/ui Theme Configuration', () => {
  beforeEach(() => {
    localStorage.removeItem(DEFAULT_THEME_STORAGE_KEY);
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults Admin ThemeService preference to system and toggles cleanly', () => {
    TestBed.configureTestingModule({
      providers: [provideEcTheme({ defaultPreference: 'system' })],
    });

    const theme = TestBed.inject(ThemeService);
    expect(theme.preference()).toBe('system');

    theme.setPreference('dark');
    expect(theme.isDark()).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
