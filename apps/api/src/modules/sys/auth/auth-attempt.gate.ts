import { Injectable } from '@nestjs/common';
import { authErrors } from './auth.errors';

interface AttemptEntry {
  count: number;
  lockedUntil?: number;
}

const MAX_EVALUATED_ATTEMPTS = 5;
const MAX_COUNTED_ATTEMPTS = 10;
const LOCKOUT_MS = 15 * 60 * 1000;

/**
 * PROVISIONAL account-wide attempt gate.
 *
 * D-039 approves the 5/10/15-minute behavior, but Migration C (`auth_attempts`)
 * is blocked by M3. Until M3 is resolved this gate enforces the same behavior
 * in process memory only: it is single-process, resets on restart, and is NOT a
 * substitute for the durable ledger. Replace it when Migration C is approved.
 */
@Injectable()
export class AuthAttemptGate {
  private readonly entries = new Map<string, AttemptEntry>();

  assertAllowed(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) {
      return;
    }

    const now = Date.now();
    if (entry.lockedUntil !== undefined) {
      if (entry.lockedUntil > now) {
        throw authErrors.rateLimited(Math.ceil((entry.lockedUntil - now) / 1000));
      }
      this.entries.delete(key);
      return;
    }

    if (entry.count >= MAX_EVALUATED_ATTEMPTS) {
      entry.count += 1;
      if (entry.count >= MAX_COUNTED_ATTEMPTS) {
        entry.lockedUntil = now + LOCKOUT_MS;
      }
      throw authErrors.rateLimited(60);
    }
  }

  recordFailure(key: string): void {
    const entry = this.entries.get(key) ?? { count: 0 };
    entry.count += 1;
    if (entry.count >= MAX_COUNTED_ATTEMPTS) {
      entry.lockedUntil = Date.now() + LOCKOUT_MS;
    }
    this.entries.set(key, entry);
  }

  recordSuccess(key: string): void {
    this.entries.delete(key);
  }

  /** Test-only helper; also usable on configuration reload. */
  clear(): void {
    this.entries.clear();
  }
}
