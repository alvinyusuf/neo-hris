process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.IP_HASH_SECRET ??= 'test-ip-hash-secret';

import { PrismaClient } from '@prisma/client';
import { AuthAttemptService } from '../src/modules/sys/auth/auth-attempt.service';
import { IdentityKeyService } from '../src/modules/sys/auth/identity-key.service';
import { IpThrottleService } from '../src/modules/sys/auth/ip-throttle.service';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const KEY_V1 = Buffer.alloc(32, 1).toString('base64');
const KEY_V2 = Buffer.alloc(32, 2).toString('base64');
const TENANT = '93939393-9393-9393-9393-939393939393';

function configureKeys(active: number, keys: Record<string, string>): void {
  process.env.AUTH_IDENTITY_KEYS = JSON.stringify(keys);
  process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION = String(active);
}

async function statusOf(promise: Promise<unknown>): Promise<number | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return (error as { getStatus?: () => number }).getStatus?.();
  }
}

describe('SYS security persistence (integration)', () => {
  const prisma = new PrismaClient();
  const db = prisma as unknown as PrismaService;
  let keys: IdentityKeyService;
  let attempts: AuthAttemptService;
  let ipThrottle: IpThrottleService;

  beforeAll(async () => {
    configureKeys(1, { 1: KEY_V1 });
    keys = new IdentityKeyService();
    attempts = new AuthAttemptService(db, keys);
    ipThrottle = new IpThrottleService(db);

    await prisma.authAttemptEvent.deleteMany();
    await prisma.authAttempt.deleteMany();
    await prisma.ipRateLimit.deleteMany();
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
    await prisma.tenant.create({
      data: { id: TENANT, name: 'Security Persistence', companyCode: 'sec-persist-test' },
    });
  });

  afterAll(async () => {
    await prisma.authAttemptEvent.deleteMany();
    await prisma.authAttempt.deleteMany();
    await prisma.ipRateLimit.deleteMany();
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
    await prisma.$disconnect();
  });

  it('fails closed on missing or invalid identity-key configuration', () => {
    const savedKeys = process.env.AUTH_IDENTITY_KEYS;
    const savedActive = process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION;

    delete process.env.AUTH_IDENTITY_KEYS;
    expect(() => new IdentityKeyService()).toThrow(/AUTH_IDENTITY_KEYS/);

    process.env.AUTH_IDENTITY_KEYS = JSON.stringify({ 1: Buffer.alloc(16, 1).toString('base64') });
    expect(() => new IdentityKeyService()).toThrow(/256 bits/);

    process.env.AUTH_IDENTITY_KEYS = JSON.stringify({ 1: KEY_V1 });
    process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION = '9';
    expect(() => new IdentityKeyService()).toThrow(/ACTIVE_VERSION/);

    process.env.AUTH_IDENTITY_KEYS = savedKeys;
    process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION = savedActive;
  });

  it('preserves the brute-force budget across key rotation', async () => {
    const identity = 'rotation@example.test';
    const first = await attempts.begin(identity, TENANT);
    await attempts.recordFailure(first);

    configureKeys(2, { 1: KEY_V1, 2: KEY_V2 });
    const rotatedKeys = new IdentityKeyService();
    const rotatedAttempts = new AuthAttemptService(db, rotatedKeys);

    const second = await rotatedAttempts.begin(identity, TENANT);
    await rotatedAttempts.recordFailure(second);

    const rows = await prisma.authAttempt.findMany({
      where: { identityHash: { in: rotatedKeys.candidates(identity).map((key) => key.hash) } },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.failureCount).toBe(2);

    configureKeys(1, { 1: KEY_V1 });
  });

  it('persists account-wide lockout across service instances', async () => {
    const identity = 'lockout@example.test';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const context = await attempts.begin(identity, TENANT);
      await attempts.recordFailure(context);
    }

    expect(await statusOf(attempts.begin(identity, TENANT))).toBe(429);

    const otherInstance = new AuthAttemptService(db, keys);
    expect(await statusOf(otherInstance.begin(identity, TENANT))).toBe(429);
  });

  it('rejects a duplicate active attempt with 409', async () => {
    const identity = 'duplicate@example.test';
    const first = await attempts.begin(identity, TENANT);
    expect(await statusOf(attempts.begin(identity, TENANT))).toBe(409);
    await attempts.recordFailure(first);
  });

  it('persists IP throttling across instances and aggregates IPv6 by /64', async () => {
    const ip = '203.0.113.55';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await ipThrottle.recordFailure(ip);
    }
    expect(await statusOf(ipThrottle.assertNotLocked(ip))).toBe(429);

    const otherInstance = new IpThrottleService(db);
    expect(await statusOf(otherInstance.assertNotLocked(ip))).toBe(429);

    const v6 = '2001:db8:aa:bb::1';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await ipThrottle.recordFailure(v6);
    }
    expect(await statusOf(ipThrottle.assertNotLocked('2001:db8:aa:bb::9999'))).toBe(429);
    expect(await statusOf(ipThrottle.assertNotLocked('2001:db8:aa:cc::1'))).toBeUndefined();
  });

  it('fails closed when the security store is unavailable', async () => {
    const brokenAttempts = new AuthAttemptService(
      {
        $transaction: async () => {
          throw new Error('store down');
        },
      } as unknown as PrismaService,
      keys,
    );
    await expect(brokenAttempts.begin('down@example.test', null)).rejects.toThrow('store down');

    const brokenThrottle = new IpThrottleService({
      $queryRaw: async () => {
        throw new Error('store down');
      },
    } as unknown as PrismaService);
    await expect(brokenThrottle.checkRequest('192.0.2.1')).rejects.toThrow('store down');
  });

  it('cleans expired IP counters', async () => {
    const keyHash = 'cleanup-test-hash';
    await prisma.ipRateLimit.create({
      data: {
        keyHash,
        kind: 'request',
        count: 1,
        windowStartedAt: new Date(Date.now() - 3 * 86_400_000),
        expiresAt: new Date(Date.now() - 2 * 86_400_000),
      },
    });
    const removed = await ipThrottle.cleanup();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await prisma.ipRateLimit.findUnique({ where: { keyHash_kind: { keyHash, kind: 'request' } } })).toBeNull();
  });
});
