export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 7;
export const ABSOLUTE_SESSION_TTL_DAYS = 30;
export const REFRESH_GRACE_SECONDS = 30;

/** Argon2id parameters approved by D-032 / ADR-004 and AC-SYS-AUTH-13. */
export const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** Canonical company code: ASCII [a-z0-9-], 3-63 characters, case-insensitive. */
export const COMPANY_CODE_PATTERN = /^[a-z0-9-]{3,63}$/;
