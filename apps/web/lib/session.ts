/**
 * Placeholder session state.
 *
 * The access token is kept in memory only (D-008). The refresh token is an
 * httpOnly cookie managed by the browser and must never be read or written by
 * this module. Do not use localStorage or sessionStorage for tokens.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearSession(): void {
  accessToken = null;
}

export function hasSession(): boolean {
  return accessToken !== null;
}
