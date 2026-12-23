import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { PrismaService } from '../../../prisma/prisma.service';
import { authErrors } from './auth.errors';

const WINDOW_MS = 15 * 60 * 1000;
const COARSE_REQUEST_LIMIT = Number(process.env.AUTH_IP_COARSE_LIMIT ?? 100);
const FAILED_ATTEMPT_LIMIT = Number(process.env.AUTH_IP_FAILED_LIMIT ?? 20);
const CLEANUP_INTERVAL_MS = 60 * 1000;
const CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000;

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

interface HitResult {
  count: number;
  retryAfter: number;
}

/**
 * D-046 / D-054: PostgreSQL-backed IP throttling. Only a keyed HMAC of the IP
 * bucket is stored. Independent of the account-wide attempt ledger.
 */
@Injectable()
export class IpThrottleService {
  private lastCleanup = 0;

  constructor(private readonly prisma: PrismaService) {}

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

  async checkRequest(ip: string | undefined): Promise<void> {
    const hit = await this.hit(ip, 'request');
    if (hit.count > COARSE_REQUEST_LIMIT) {
      throw authErrors.rateLimited(hit.retryAfter);
    }
  }

  async assertNotLocked(ip: string | undefined): Promise<void> {
    const row = await this.prisma.ipRateLimit.findUnique({
      where: { keyHash_kind: { keyHash: this.keyHash(ip), kind: 'failure' } },
    });
    const now = Date.now();
    if (row && row.expiresAt.getTime() > now && row.count >= FAILED_ATTEMPT_LIMIT) {
      throw authErrors.rateLimited(Math.ceil((row.expiresAt.getTime() - now) / 1000));
    }
  }

  async recordFailure(ip: string | undefined): Promise<void> {
    await this.hit(ip, 'failure');
  }

  async cleanup(): Promise<number> {
    const result = await this.prisma.ipRateLimit.deleteMany({
      where: { expiresAt: { lt: new Date(Date.now() - CLEANUP_GRACE_MS) } },
    });
    return result.count;
  }

  private keyHash(ip: string | undefined): string {
    const secret = process.env.IP_HASH_SECRET;
    if (!secret) {
      throw new Error('IP_HASH_SECRET is required');
    }
    return createHmac('sha256', secret).update(this.bucket(ip)).digest('hex');
  }

  private async hit(ip: string | undefined, kind: string): Promise<HitResult> {
    const keyHash = this.keyHash(ip);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + WINDOW_MS);

    const rows = await this.prisma.$queryRaw<{ count: number; expires_at: Date }[]>`
      INSERT INTO "ip_rate_limits" ("key_hash", "kind", "count", "window_started_at", "expires_at")
      VALUES (${keyHash}, ${kind}, 1, ${now}, ${expiresAt})
      ON CONFLICT ("key_hash", "kind") DO UPDATE SET
        "count" = CASE WHEN "ip_rate_limits"."expires_at" <= ${now} THEN 1 ELSE "ip_rate_limits"."count" + 1 END,
        "window_started_at" = CASE WHEN "ip_rate_limits"."expires_at" <= ${now} THEN ${now} ELSE "ip_rate_limits"."window_started_at" END,
        "expires_at" = CASE WHEN "ip_rate_limits"."expires_at" <= ${now} THEN ${expiresAt} ELSE "ip_rate_limits"."expires_at" END
      RETURNING "count", "expires_at"`;

    const row = rows[0];
    if (!row) {
      throw new Error('IP throttle upsert returned no row');
    }

    if (Date.now() - this.lastCleanup > CLEANUP_INTERVAL_MS) {
      this.lastCleanup = Date.now();
      await this.cleanup();
    }

    return {
      count: row.count,
      retryAfter: Math.max(1, Math.ceil((row.expires_at.getTime() - now.getTime()) / 1000)),
    };
  }
}
