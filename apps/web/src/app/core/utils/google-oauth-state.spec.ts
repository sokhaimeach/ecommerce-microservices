import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  consumeAndValidateGoogleOAuthState,
  createGoogleOAuthState,
} from './google-oauth-state';

describe('google-oauth-state CSRF helper', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates a cryptographic nonce and validates it once', () => {
    const state = createGoogleOAuthState('/checkout');
    expect(state.length).toBeGreaterThanOrEqual(32);

    const first = consumeAndValidateGoogleOAuthState(state);
    expect(first).toEqual({ valid: true, redirectTarget: '/checkout' });

    // One-time use: replaying the same state must fail
    const replay = consumeAndValidateGoogleOAuthState(state);
    expect(replay.valid).toBe(false);
  });

  it('rejects mismatched or missing OAuth state', () => {
    createGoogleOAuthState('/profile');
    const mismatched = consumeAndValidateGoogleOAuthState('forged-state-value');
    expect(mismatched.valid).toBe(false);

    createGoogleOAuthState('/profile');
    const missing = consumeAndValidateGoogleOAuthState(null);
    expect(missing.valid).toBe(false);
  });

  it('sanitizes external open-redirect targets back to /profile', () => {
    const state = createGoogleOAuthState('//evil.example/phish');
    const res = consumeAndValidateGoogleOAuthState(state);
    expect(res).toEqual({ valid: true, redirectTarget: '/profile' });
  });

  it('rejects expired OAuth state', () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValueOnce(now);
    const state = createGoogleOAuthState('/profile');

    vi.spyOn(Date, 'now').mockReturnValueOnce(now + 11 * 60 * 1000);
    const res = consumeAndValidateGoogleOAuthState(state);
    expect(res.valid).toBe(false);
  });
});
