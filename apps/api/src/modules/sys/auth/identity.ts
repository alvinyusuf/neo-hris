import { domainToASCII } from 'node:url';
import { COMPANY_CODE_PATTERN } from './auth.constants';

/** D-040: stored code is canonical; matching is case-insensitive. */
export function normalizeCompanyCode(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidCompanyCode(code: string): boolean {
  return COMPANY_CODE_PATTERN.test(code);
}

const LOCAL_PART_PATTERN = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/;

/**
 * D-041 / V4 §4.4: trim, NFC, split at the last `@`, IDNA domain to ASCII
 * lowercase, ASCII dot-atom local part lowercased. Returns null when malformed.
 */
export function normalizeEmail(raw: string): string | null {
  const trimmed = raw.trim().normalize('NFC');
  const at = trimmed.lastIndexOf('@');
  if (at <= 0 || at === trimmed.length - 1) {
    return null;
  }

  const local = trimmed.slice(0, at);
  const domain = domainToASCII(trimmed.slice(at + 1)).toLowerCase();
  if (
    !domain ||
    !LOCAL_PART_PATTERN.test(local) ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..')
  ) {
    return null;
  }

  return `${local.toLowerCase()}@${domain}`;
}
