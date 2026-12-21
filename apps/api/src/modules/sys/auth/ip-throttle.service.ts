import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import { authErrors } from './auth.errors';

const WINDOW_MS = 15 * 60 * 1000;
const COARSE_REQUEST_LIMIT = Number(process.env.AUTH_IP_COARSE_LIMIT ?? 100);
const FAILED_ATTEMPT_LIMIT = Number(process.env.AUTH_IP_FAILED_LIMIT ?? 20);

interface WindowEntry {
  count: number;
  resetAt: number;
}

function expandIpv6(ip: string): string[] | null {
  const [head, tail] = ip.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  if (tail === undefined) {
    return headParts.length === 8 ? headParts : null;
  }
  const missing = 8 - headParts.length - tailParts.length;
  if (missing < 0) {
    return null;
  }
  return [...headParts, ...Array<string>(missing).fill('0'), ...tailParts];
}

/**
 * PROVISIONAL in-memory IP throttle (D-046). No Redis or other infrastructure is
 * approved, so windows are per-process and reset on restart. It is independent
 * of the account-wide attempt gate.
 */
@Injectable()
export class IpThrottleService {
  private readonly requests = new Map<string, WindowEntry>();
  private readonly failures = new Map<string, WindowEntry>();

  /** IPv6 buckets aggregate by /64; IPv4 and unknown values are used as-is. */
  bucket(ip: string | undefined): string {
    const value = (ip ?? '').replace(/^::ffff:/, '');
    if (!value) {
      return 'unknown';
    }
    if (isIP(value) !== 6) {
      return value;
    }
    const hextets = expandIpv6(value);
    return hextets ? `${hextets.slice(0, 4).join(':')}::/64` : value;
  }

  checkRequest(ip: string | undefined): void {
    this.hit(this.requests, this.bucket(ip), COARSE_REQUEST_LIMIT);
  }

  assertNotLocked(ip: string | undefined): void {
    const entry = this.failures.get(this.bucket(ip));
    if (!entry || entry.resetAt <= Date.now()) {
      return;
    }
    if (entry.count >= FAILED_ATTEMPT_LIMIT) {
      throw authErrors.rateLimited(Math.ceil((entry.resetAt - Date.now()) / 1000));
    }
  }

  recordFailure(ip: string | undefined): void {
    this.hit(this.failures, this.bucket(ip), Number.MAX_SAFE_INTEGER);
  }

  clear(): void {
    this.requests.clear();
    this.failures.clear();
  }

  private hit(map: Map<string, WindowEntry>, key: string, limit: number): void {
    const now = Date.now();
    const entry = map.get(key);
    if (!entry || entry.resetAt <= now) {
      map.set(key, { count: 1, resetAt: now + WINDOW_MS });
      return;
    }
    entry.count += 1;
    if (entry.count > limit) {
      throw authErrors.rateLimited(Math.ceil((entry.resetAt - now) / 1000));
    }
  }
}
