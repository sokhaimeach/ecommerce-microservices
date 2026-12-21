const GOOGLE_OAUTH_STATE_KEY = 'clothes_google_oauth_state';
const STATE_TTL_MS = 10 * 60 * 1000;

interface StoredOAuthState {
  nonce: string;
  redirectTarget: string;
  createdAt: number;
}

export type OAuthStateValidationResult =
  | { valid: true; redirectTarget: string }
  | { valid: false; error: string };

function generateNonce(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function sanitizeRedirectTarget(target: string | null | undefined): string {
  if (target && target.startsWith('/') && !target.startsWith('//')) {
    return target;
  }
  return '/profile';
}

export function createGoogleOAuthState(redirectTarget: string): string {
  const nonce = generateNonce();
  const record: StoredOAuthState = {
    nonce,
    redirectTarget: sanitizeRedirectTarget(redirectTarget),
    createdAt: Date.now(),
  };
  sessionStorage.setItem(GOOGLE_OAUTH_STATE_KEY, JSON.stringify(record));
  return nonce;
}

export function consumeAndValidateGoogleOAuthState(
  receivedState: string | null,
): OAuthStateValidationResult {
  const raw = sessionStorage.getItem(GOOGLE_OAUTH_STATE_KEY);
  sessionStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);

  if (!receivedState || !receivedState.trim()) {
    return { valid: false, error: 'Missing OAuth state parameter. Please try signing in again.' };
  }

  if (!raw) {
    return {
      valid: false,
      error: 'OAuth session expired or invalid. Please initiate Google Sign-In again.',
    };
  }

  let parsed: StoredOAuthState;
  try {
    parsed = JSON.parse(raw) as StoredOAuthState;
  } catch {
    return { valid: false, error: 'Corrupted OAuth state. Please try signing in again.' };
  }

  if (Date.now() - parsed.createdAt > STATE_TTL_MS) {
    return { valid: false, error: 'Google Sign-In session timed out. Please try again.' };
  }

  if (receivedState !== parsed.nonce) {
    return {
      valid: false,
      error: 'Invalid OAuth state parameter (CSRF check failed). Please try signing in again.',
    };
  }

  return {
    valid: true,
    redirectTarget: sanitizeRedirectTarget(parsed.redirectTarget),
  };
}
