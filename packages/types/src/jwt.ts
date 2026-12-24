/** Lightweight browser-safe JWT payload decoder and expiry validator. */

export interface JwtPayload {
  exp?: number;
  iat?: number;
  jti?: string;
  user_id?: number | string;
  email?: string;
  username?: string;
  role?: string;
  is_staff?: boolean;
  is_superuser?: boolean;
  token_type?: 'access' | 'refresh' | string;
  [key: string]: unknown;
}

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const base64 = normalized + padding;
  return atob(base64);
}

/** Decode the JSON payload of a 3-part JWT without verifying signature (client-side expiry inspection). */
export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  try {
    const json = decodeBase64Url(parts[1]);
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as JwtPayload) : null;
  } catch {
    return null;
  }
}

/** Return token expiration timestamp in milliseconds, or null if missing/unparseable. */
export function getJwtExpiryMs(token: string | null | undefined): number | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return null;
  }
  return payload.exp * 1000;
}

/**
 * Return true if the JWT is missing, malformed, or expired (within `leewaySeconds` of now).
 */
export function isJwtExpired(
  token: string | null | undefined,
  leewaySeconds = 30,
  nowMs: number = Date.now(),
): boolean {
  const expiryMs = getJwtExpiryMs(token);
  if (expiryMs === null) return true;
  return nowMs >= expiryMs - leewaySeconds * 1000;
}
