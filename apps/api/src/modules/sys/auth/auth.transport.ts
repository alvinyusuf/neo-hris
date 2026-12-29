import { randomBytes } from 'node:crypto';
import { authErrors } from './auth.errors';

export type AuthTransport = 'web' | 'mobile' | 'api';

export const TRANSPORT_HEADER = 'x-auth-transport';
export const REFRESH_COOKIE = 'refresh_token';
export const CSRF_COOKIE = 'csrf_token';
export const AUTH_COOKIE_PATH = '/api/v1/auth';
const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
  hostname?: string;
  secure?: boolean;
}

export interface ResponseLike {
  setHeader(name: string, value: string | string[]): void;
}

export function headerValue(
  request: RequestLike,
  name: string,
): string | undefined {
  const value = request.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

/** Explicit selector only; never inferred from User-Agent or Origin. */
export function parseTransport(value: string | undefined): AuthTransport {
  if (value === 'web' || value === 'mobile' || value === 'api') {
    return value;
  }
  throw authErrors.badRequest(
    value ? `Unsupported X-Auth-Transport: ${value}.` : 'X-Auth-Transport is required.',
  );
}

export function parseCookies(request: RequestLike): Record<string, string> {
  const header = headerValue(request, 'cookie');
  if (!header) {
    return {};
  }
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) {
      continue;
    }
    const name = part.slice(0, index).trim();
    if (name) {
      cookies[name] = decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return cookies;
}

function secureCookie(request: RequestLike): boolean {
  const host = (request.hostname ?? '').toLowerCase();
  const localhost = host === '' || host === 'localhost' || host === '127.0.0.1' || host === '::1';
  return !localhost || request.secure === true;
}

function serialize(
  name: string,
  value: string,
  request: RequestLike,
  options: { httpOnly: boolean; path?: string } & ({ maxAge: number } | { expires: Date }),
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? AUTH_COOKIE_PATH}`,
    'expires' in options ? `Expires=${options.expires.toUTCString()}` : `Max-Age=${options.maxAge}`,
    'SameSite=Lax',
  ];
  if (options.httpOnly) {
    parts.push('HttpOnly');
  }
  if (secureCookie(request)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

/** Web refresh cookie plus the readable double-submit CSRF cookie. */
export function webLoginCookies(
  request: RequestLike,
  refreshToken: string,
): string[] {
  return [
    serialize(REFRESH_COOKIE, refreshToken, request, {
      httpOnly: true,
      maxAge: COOKIE_MAX_AGE_SECONDS,
    }),
    // Readable by the web app for double-submit, so its path is the site root.
    serialize(CSRF_COOKIE, randomBytes(32).toString('base64url'), request, {
      httpOnly: false,
      maxAge: COOKIE_MAX_AGE_SECONDS,
      path: '/',
    }),
  ];
}

export function webRefreshCookie(request: RequestLike, refreshToken: string, expires: Date): string {
  return serialize(REFRESH_COOKIE, refreshToken, request, {
    httpOnly: true,
    expires,
  });
}

/**
 * Re-issued on every successful Web refresh with the same double-submit value
 * presented by the client (never rotated). `expires` is the committed
 * successor expiry returned by refresh, so the CSRF cookie lifetime tracks
 * the refresh cookie and can never outlive the absolute session cap (F1).
 */
export function webCsrfCookie(request: RequestLike, csrfValue: string, expires: Date): string {
  return serialize(CSRF_COOKIE, csrfValue, request, {
    httpOnly: false,
    path: '/',
    expires,
  });
}

export function clearWebCookies(request: RequestLike): string[] {
  return [
    serialize(REFRESH_COOKIE, '', request, { httpOnly: true, maxAge: 0 }),
    serialize(CSRF_COOKIE, '', request, { httpOnly: false, maxAge: 0, path: '/' }),
  ];
}

/**
 * Cookie-driven endpoints require Origin/Referer validation plus the
 * double-submit header (ADR-004 AUTH-P-08). SameSite alone is not sufficient.
 */
export function assertCsrf(request: RequestLike): void {
  const origin = headerValue(request, 'origin') ?? headerValue(request, 'referer');
  if (!origin) {
    throw authErrors.forbidden();
  }

  let originHostname: string;
  try {
    originHostname = new URL(origin).hostname;
  } catch {
    throw authErrors.forbidden();
  }

  const allowed = new Set<string>();
  if (request.hostname) {
    allowed.add(request.hostname.toLowerCase());
  }
  if (process.env.WEB_ORIGIN) {
    try {
      allowed.add(new URL(process.env.WEB_ORIGIN).hostname.toLowerCase());
    } catch {
      // Ignore an invalid configuration; the request host still applies.
    }
  }
  if (!allowed.has(originHostname.toLowerCase())) {
    throw authErrors.forbidden();
  }

  const cookies = parseCookies(request);
  const header = headerValue(request, 'x-csrf-token');
  if (!cookies[CSRF_COOKIE] || !header || cookies[CSRF_COOKIE] !== header) {
    throw authErrors.forbidden();
  }
}
