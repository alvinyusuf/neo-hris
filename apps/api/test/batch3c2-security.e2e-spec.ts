process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.IP_HASH_SECRET ??= 'test-ip-hash-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { Logger } from '@nestjs/common';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash as argon2Hash } from '@node-rs/argon2';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { AuditService } from '../src/modules/sys/audit/audit.service';
import { AuthController } from '../src/modules/sys/auth/auth.controller';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { AuthRepository } from '../src/modules/sys/auth/auth.repository';
import { IdentityKeyService } from '../src/modules/sys/auth/identity-key.service';
import { AttendanceRetentionService } from '../src/modules/att/att.retention';
import { PrismaService } from '../src/prisma/prisma.service';
import { assertSafeSeedTarget } from '../src/scripts/seed-guard';

const target = assertSafeSeedTarget({
  databaseUrl: process.env.DATABASE_URL,
  allowSeed: 'true',
  nodeEnv: process.env.NODE_ENV,
});
if (target.databaseName !== 'neo_hris_test') {
  throw new Error('Batch 3C.2 requires the designated disposable neo_hris_test database.');
}

const SUITE_IP = '192.0.2.32';
const IP_FAULT_TEST = '192.0.2.33';
const ipKey = (ip: string) => createHmac('sha256', process.env.IP_HASH_SECRET!).update(ip).digest('hex');
const suiteIpKeys = [SUITE_IP, IP_FAULT_TEST].map(ipKey);
const TENANT_A = '3c200000-0000-4000-8000-0000000000a1';
const TENANT_B = '3c200000-0000-4000-8000-0000000000b1';
const TENANT_IDS = [TENANT_A, TENANT_B];
const PASSWORD = 'CorrectHorseBatteryStaple!';
const TEMP_PASSWORD = 'ResetMarkerPass!42x';
const NEW_PASSWORD = 'ChangedMarkerPass!42x';
const LEAVE_REASON_MARKER = 'LEAVE-REASON-MARKER-3C2';
const DECISION_NOTE_MARKER = 'DECISION-NOTE-MARKER-3C2';
const ADDRESS_MARKER = 'ADDRESS-MARKER-3C2';
const PHONE_MARKER = 'PHONE-MARKER-3C2';
const GPS_LAT = -6.200001;
const GPS_LON = 106.800001;

const collectedSecrets: string[] = [];
const collect = (value: unknown) => {
  if (typeof value === 'string' && value.length >= 8) collectedSecrets.push(value);
};
const origStderrWrite = process.stderr.write.bind(process.stderr);
const observe = (label: string, value: Record<string, unknown>) => {
  origStderrWrite(`QA3C2OBSERVE ${label} ${JSON.stringify(value)}\n`);
};

function cookieValues(setCookie: string[] | string | undefined): string[] {
  if (!setCookie) return [];
  return Array.isArray(setCookie) ? setCookie : [setCookie];
}
function cookieValue(setCookie: string[] | string | undefined, name: string): string | undefined {
  for (const raw of cookieValues(setCookie)) {
    const [pair] = raw.split(';');
    const [key, ...rest] = (pair ?? '').split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}
function cookieRaw(setCookie: string[] | string | undefined, name: string): string | undefined {
  return cookieValues(setCookie).find((raw) => raw.startsWith(`${name}=`));
}
function cookieExpires(raw: string | undefined): number | null {
  const match = raw ? /Expires=([^;]+)/i.exec(raw) : null;
  if (!match?.[1]) return null;
  const time = Date.parse(match[1]);
  return Number.isNaN(time) ? null : time;
}
function familyFromAccess(token: string): string {
  const payload = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as {
    sid: string;
  };
  return payload.sid;
}

type JarEntry = { value: string; raw: string };
type Jar = Map<string, JarEntry>;
function jarFrom(setCookie: string[] | string | undefined): Jar {
  const jar: Jar = new Map();
  applyToJar(jar, setCookie);
  return jar;
}
function applyToJar(jar: Jar, setCookie: string[] | string | undefined): void {
  for (const raw of cookieValues(setCookie)) {
    const [pair] = raw.split(';');
    const eq = (pair ?? '').indexOf('=');
    if (eq < 0) continue;
    const name = (pair ?? '').slice(0, eq).trim();
    const value = (pair ?? '').slice(eq + 1);
    if (/Max-Age=0/i.test(raw)) jar.delete(name);
    else jar.set(name, { value, raw });
  }
}
function jarCookieHeader(jar: Jar, omit: string[] = []): string {
  return [...jar.entries()]
    .filter(([name]) => !omit.includes(name))
    .map(([name, entry]) => `${name}=${entry.value}`)
    .join('; ');
}

describe('Batch 3C.2 security/tenant/tx probes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;
  let databaseVerified = false;
  let fixtureIp = SUITE_IP;
  const logChunks: string[] = [];
  let logSpies: Array<{ mockRestore: () => void }> = [];

  const ids = {
    locationA: '', locationB: '',
    empSubA: '', empMgrA: '', empPwA: '', empResetA: '',
    empSubB: '', empMgrB: '',
    userSubA: '', userMgrA: '', userHrA: '', userAdminA: '', userPwA: '', userResetA: '',
    userSubB: '', userMgrB: '', userHrB: '',
    leaveTypeA: '', leaveTypeB: '',
    holidayB: '', contactB: '',
    attEventMgrA: '',
  };

  const api = () => {
    const agent = request(app.getHttpServer());
    const withTransport = <T extends { set(field: string, value: string): T }>(test: T): T =>
      test.set('X-Auth-Transport', 'api');
    return {
      get: (p: string) => withTransport(agent.get(p)),
      post: (p: string) => withTransport(agent.post(p)),
      patch: (p: string) => withTransport(agent.patch(p)),
      delete: (p: string) => withTransport(agent.delete(p)),
    };
  };

  // Token cache: IpThrottleGuard counts every login/refresh request (100/15min/IP bucket,
  // ip-throttle.service.ts). Reusing one access token per user keeps this suite's counted
  // requests low so co-resident suites in the full run are not starved (access TTL 15min >> suite time).
  const tokenCache = new Map<string, string>();
  const loginAs = async (email: string, companyCode = 'c2-a-test'): Promise<string> => {
    const cacheKey = `${companyCode}|${email}`;
    const cached = tokenCache.get(cacheKey);
    if (cached) return cached;
    const response = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    collect(response.body.access_token);
    collect(response.body.refresh_token);
    tokenCache.set(cacheKey, response.body.access_token as string);
    return response.body.access_token as string;
  };

  const webLogin = async (email: string, companyCode = 'c2-a-test') => {
    const response = await api()
      .post('/api/v1/auth/login')
      .set('X-Auth-Transport', 'web')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    collect(response.body.access_token);
    const jar = jarFrom(response.headers['set-cookie']);
    collect(jar.get('refresh_token')?.value);
    collect(jar.get('csrf_token')?.value);
    return { response, jar, access: response.body.access_token as string };
  };

  const webRefresh = (jar: Jar, overrides: {
    origin?: string | null;
    referer?: string | null;
    csrfHeader?: string | null;
    omitCookies?: string[];
    cookieHeader?: string;
  } = {}) => {
    let req = request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('X-Auth-Transport', 'web')
      .set('Cookie', overrides.cookieHeader ?? jarCookieHeader(jar, overrides.omitCookies ?? []));
    if (overrides.origin !== null) req = req.set('Origin', overrides.origin ?? 'http://127.0.0.1');
    if (overrides.referer) req = req.set('Referer', overrides.referer);
    const headerValue = overrides.csrfHeader === undefined
      ? jar.get('csrf_token')?.value
      : overrides.csrfHeader;
    if (headerValue !== null && headerValue !== undefined) req = req.set('X-CSRF-Token', headerValue);
    return req;
  };

  const webLogout = (jar: Jar, access: string, overrides: {
    origin?: string | null;
    csrfHeader?: string | null;
    omitCookies?: string[];
  } = {}) => {
    let req = request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('X-Auth-Transport', 'web')
      .set('Authorization', `Bearer ${access}`)
      .set('Cookie', jarCookieHeader(jar, overrides.omitCookies ?? []));
    if (overrides.origin !== null) req = req.set('Origin', overrides.origin ?? 'http://127.0.0.1');
    const headerValue = overrides.csrfHeader === undefined
      ? jar.get('csrf_token')?.value
      : overrides.csrfHeader;
    if (headerValue !== null && headerValue !== undefined) req = req.set('X-CSRF-Token', headerValue);
    return req;
  };

  const sessionSnapshot = async (familyId: string) => {
    const rows = await prisma.session.findMany({
      where: { familyId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      rotatedAt: row.rotatedAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      replacedBySessionId: row.replacedBySessionId,
    }));
  };

  const failAfterAuditWrite = (action: string) => {
    const record = AuditService.prototype.record;
    return jest.spyOn(AuditService.prototype, 'record').mockImplementation(async function (this: AuditService, client, event) {
      await record.call(this, client, event);
      if (event.action === action) throw new Error('qa-3c2 injected post-audit failure');
    });
  };

  const clock = (token: string, body: Record<string, unknown>, key: string) =>
    api()
      .post('/api/v1/attendance/clock-in')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key)
      .send(body);

  const asTenant = <T>(tenantId: string, fn: () => Promise<T>) =>
    tenantContext.runAsync({ tenantId }, fn);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: object, _res: unknown, next: () => void) => {
      // Isolate this suite's IP buckets while exercising the real throttle.
      Object.defineProperty(req, 'ip', { value: fixtureIp });
      next();
    });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
    tenantContext = app.get(TenantContext);
    expect(await prisma.$queryRaw`SELECT current_database() AS name`).toEqual([{ name: 'neo_hris_test' }]);
    databaseVerified = true;
    await prisma.ipRateLimit.deleteMany({ where: { keyHash: { in: suiteIpKeys } } });

    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    const rawTables = [
      'leave_balance_transactions', 'leave_requests', 'leave_balances', 'leave_types',
      'holidays', 'attendance_events', 'attendance_days', 'emergency_contacts',
      'employees', 'work_locations',
    ];
    for (const table of rawTables) {
      await prisma.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`, TENANT_IDS);
    }
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: '3C2 A', companyCode: 'c2-a-test' },
        { id: TENANT_B, name: '3C2 B', companyCode: 'c2-b-test' },
      ],
    });
    const asTenant = <T>(tenantId: string, fn: () => Promise<T>) =>
      tenantContext.runAsync({ tenantId }, fn);

    const locA = await asTenant(TENANT_A, () =>
      prisma.workLocation.create({
        data: { tenantId: TENANT_A, name: '3C2 Office A', latitude: -6.2, longitude: 106.8, gpsRadiusM: 100, gpsAccuracyThresholdM: 50, timezone: 'Asia/Jakarta' },
      }));
    const locB = await asTenant(TENANT_B, () =>
      prisma.workLocation.create({
        data: { tenantId: TENANT_B, name: '3C2 Office B', latitude: -6.2, longitude: 106.8, gpsRadiusM: 100, gpsAccuracyThresholdM: 50, timezone: 'Asia/Jakarta' },
      }));
    ids.locationA = locA.id;
    ids.locationB = locB.id;

    const joinDate = new Date('2026-01-01');
    const mkEmp = (tenantId: string, employeeNo: string, locationId: string, managerId?: string) =>
      asTenant(tenantId, () =>
        prisma.employee.create({
          data: { tenantId, employeeNo, fullName: employeeNo, joinDate, workLocationId: locationId, managerId },
        }));
    const mgrA = await mkEmp(TENANT_A, 'C2-MGR-A', ids.locationA);
    const subA = await mkEmp(TENANT_A, 'C2-SUB-A', ids.locationA, mgrA.id);
    const pwA = await mkEmp(TENANT_A, 'C2-PW-A', ids.locationA);
    const resetA = await mkEmp(TENANT_A, 'C2-RESET-A', ids.locationA);
    const mgrB = await mkEmp(TENANT_B, 'C2-MGR-B', ids.locationB);
    const subB = await mkEmp(TENANT_B, 'C2-SUB-B', ids.locationB, mgrB.id);
    ids.empMgrA = mgrA.id; ids.empSubA = subA.id; ids.empPwA = pwA.id; ids.empResetA = resetA.id;
    ids.empMgrB = mgrB.id; ids.empSubB = subB.id;

    const passwordHash = await argon2Hash(PASSWORD, ARGON2_OPTIONS);
    const users = await prisma.user.createManyAndReturn({
      data: [
        { tenantId: TENANT_A, email: 'c2sub-a@example.test', passwordHash, role: 'EMPLOYEE', employeeId: subA.id },
        { tenantId: TENANT_A, email: 'c2mgr-a@example.test', passwordHash, role: 'MANAGER', employeeId: mgrA.id },
        { tenantId: TENANT_A, email: 'c2hr-a@example.test', passwordHash, role: 'HR_ADMIN' },
        { tenantId: TENANT_A, email: 'c2admin-a@example.test', passwordHash, role: 'COMPANY_ADMIN' },
        { tenantId: TENANT_A, email: 'c2pw-a@example.test', passwordHash, role: 'EMPLOYEE', employeeId: pwA.id },
        { tenantId: TENANT_A, email: 'c2reset-a@example.test', passwordHash, role: 'EMPLOYEE', employeeId: resetA.id },
        { tenantId: TENANT_B, email: 'c2sub-b@example.test', passwordHash, role: 'EMPLOYEE', employeeId: subB.id },
        { tenantId: TENANT_B, email: 'c2mgr-b@example.test', passwordHash, role: 'MANAGER', employeeId: mgrB.id },
        { tenantId: TENANT_B, email: 'c2hr-b@example.test', passwordHash, role: 'HR_ADMIN' },
      ],
    });
    const byEmail = (email: string) => users.find((u) => u.email === email)!.id;
    ids.userSubA = byEmail('c2sub-a@example.test');
    ids.userMgrA = byEmail('c2mgr-a@example.test');
    ids.userHrA = byEmail('c2hr-a@example.test');
    ids.userAdminA = byEmail('c2admin-a@example.test');
    ids.userPwA = byEmail('c2pw-a@example.test');
    ids.userResetA = byEmail('c2reset-a@example.test');
    ids.userSubB = byEmail('c2sub-b@example.test');
    ids.userMgrB = byEmail('c2mgr-b@example.test');
    ids.userHrB = byEmail('c2hr-b@example.test');

    const contactB = await asTenant(TENANT_B, () =>
      prisma.emergencyContact.create({
        data: { tenantId: TENANT_B, employeeId: subB.id, name: 'B Contact', phone: '081100000000', isPrimary: true },
      }));
    ids.contactB = contactB.id;

    const hrB = await loginAs('c2hr-b@example.test', 'c2-b-test');
    const holiday = await api()
      .post('/api/v1/holidays')
      .set('Authorization', `Bearer ${hrB}`)
      .send({ holiday_date: '2026-12-25', name: 'B Holiday' })
      .expect(201);
    ids.holidayB = holiday.body.id as string;

    const subBToken = await loginAs('c2sub-b@example.test', 'c2-b-test');
    await clock(subBToken, { latitude: -6.2, longitude: 106.8, accuracy_m: 20 }, 'qa3c2-setup-b-clock-01').expect(201);

    // In-process log capture for §5 (Nest Logger + console). Restored in afterAll.
    const push = (...args: unknown[]) => {
      try {
        logChunks.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a) ?? String(a))).join(' '));
      } catch {
        logChunks.push(String(args[0] ?? ''));
      }
    };
    logSpies = [
      jest.spyOn(console, 'log').mockImplementation((...a: unknown[]) => push(...a)),
      jest.spyOn(console, 'info').mockImplementation((...a: unknown[]) => push(...a)),
      jest.spyOn(console, 'warn').mockImplementation((...a: unknown[]) => push(...a)),
      jest.spyOn(console, 'error').mockImplementation((...a: unknown[]) => push(...a)),
      jest.spyOn(console, 'debug').mockImplementation((...a: unknown[]) => push(...a)),
      jest.spyOn(Logger.prototype, 'log').mockImplementation((...a: any[]) => push(...a)),
      jest.spyOn(Logger.prototype, 'warn').mockImplementation((...a: any[]) => push(...a)),
      jest.spyOn(Logger.prototype, 'error').mockImplementation((...a: any[]) => push(...a)),
      jest.spyOn(Logger.prototype, 'debug').mockImplementation((...a: any[]) => push(...a)),
      jest.spyOn(Logger.prototype, 'verbose').mockImplementation((...a: any[]) => push(...a)),
      jest.spyOn(process.stdout, 'write').mockImplementation(((chunk: any) => { push(String(chunk)); return true; }) as never),
      jest.spyOn(process.stderr, 'write').mockImplementation(((chunk: any) => { push(String(chunk)); return true; }) as never),
    ];
  });

  afterAll(async () => {
    if (!databaseVerified) {
      await app?.close();
      return;
    }
    await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS qa_3c2_fail_attendance_day_insert ON attendance_days');
    await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS qa_3c2_fail_attendance_day()');
    for (const spy of logSpies) spy.mockRestore();
    logSpies = [];
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    const rawTables = [
      'leave_balance_transactions', 'leave_requests', 'leave_balances', 'leave_types',
      'holidays', 'attendance_events', 'attendance_days', 'emergency_contacts',
      'employees', 'work_locations',
    ];
    for (const table of rawTables) {
      await prisma.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`, TENANT_IDS);
    }
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await prisma.ipRateLimit.deleteMany({ where: { keyHash: { in: suiteIpKeys } } });
    await app.close();
  });

  it('finalizes rejected login and accounts for the failed IP attempt even if audit writing fails', async () => {
    const keyHash = ipKey(IP_FAULT_TEST);
    const failureLimit = Number(process.env.AUTH_IP_FAILED_LIMIT ?? 20);
    const ipWhere = { keyHash_kind: { keyHash, kind: 'failure' } };
    await prisma.ipRateLimit.create({
      data: {
        ...ipWhere.keyHash_kind,
        count: failureLimit - 1,
        windowStartedAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60_000),
      },
    });
    const email = 'c2-audit-fault@example.test';
    const identityHash = app.get(IdentityKeyService).active(JSON.stringify(['c2-a-test', email])).hash;
    const payload = { company_code: 'c2-a-test', email, password: 'invalid-3c2-audit-fault' };
    const auditFailure = jest.spyOn(AuditService.prototype, 'record')
      .mockRejectedValueOnce(new Error('qa-3c2 injected login audit failure'));
    fixtureIp = IP_FAULT_TEST;
    try {
      const failed = await api().post('/api/v1/auth/login').send(payload).expect(500);
      expect(failed.headers['set-cookie']).toBeUndefined();
      expect(failed.body.access_token).toBeUndefined();
      expect(auditFailure).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
        action: 'auth.login.failed',
      }));
      expect(await prisma.authAttempt.findUnique({ where: { identityHash } })).toMatchObject({
        failureCount: 1, activeAttemptId: null, activeAttemptExpiresAt: null,
      });
      const events = await prisma.authAttemptEvent.findMany({ where: { identityHash } });
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ outcome: 'INVALID_CREDENTIALS', finalizedAt: expect.any(Date) });
      expect(await prisma.ipRateLimit.findUnique({ where: ipWhere })).toMatchObject({ count: failureLimit });
      const throttled = await api().post('/api/v1/auth/login').send(payload).expect(429);
      expect(Number(throttled.headers['retry-after'])).toBeGreaterThan(0);
      expect(await prisma.authAttemptEvent.findMany({ where: { identityHash } })).toEqual(events);
    } finally {
      fixtureIp = SUITE_IP;
      auditFailure.mockRestore();
    }
  });

  it('correlates committed login and known/unknown failures to finalized attempts without sensitive data', async () => {
    const knownEmail = 'c2mgr-a@example.test';
    const unknownEmail = 'c2-audit-unknown@example.test';
    const password = 'invalid-3c2-audit-marker';
    const forgedId = ids.userSubB;
    const success = await api().post('/api/v1/auth/login')
      .set('X-Request-Id', forgedId)
      .set('X-Actor-User-Id', forgedId)
      .send({ company_code: 'c2-a-test', email: knownEmail, password: PASSWORD }).expect(200);
    const session = await prisma.session.findFirstOrThrow({
      where: { familyId: familyFromAccess(success.body.access_token), tenantId: TENANT_A },
    });
    const loginWhere = { tenantId: TENANT_A, action: 'auth.login.succeeded', entityId: session.id };
    const successes = await prisma.auditLog.findMany({ where: loginWhere });
    expect(successes).toHaveLength(1);
    expect(successes[0]).toMatchObject({
      actorType: 'USER', actorUserId: ids.userMgrA, entityType: 'session',
      requestId: expect.any(String),
      metadata: { sessionId: session.id, userId: ids.userMgrA, tenantId: TENANT_A },
    });
    expect(successes[0]!.requestId).not.toBe(forgedId);
    expect(session.userId).toBe(ids.userMgrA);

    const failures = [];
    for (const email of [knownEmail, unknownEmail]) {
      const response = await api().post('/api/v1/auth/login')
        .send({ company_code: 'c2-a-test', email, password }).expect(401);
      expect(response.body.code).toBe('AUTH_INVALID_CREDENTIALS');
      expect(response.headers['set-cookie']).toBeUndefined();
      failures.push(response.body);
    }
    expect(failures[0]).toEqual(failures[1]);
    const failedRows = await prisma.auditLog.findMany({ where: { tenantId: TENANT_A, action: 'auth.login.failed' } });
    expect(failedRows).toHaveLength(2);
    for (const [email, userId] of [[knownEmail, ids.userMgrA], [unknownEmail, null]] as const) {
      const row = failedRows.find(({ actorUserId }) => actorUserId === userId)!;
      expect(row).toMatchObject({
        actorUserId: userId, entityId: userId, entityType: 'user', requestId: expect.any(String),
      });
      expect(row.metadata).toEqual({ reason: 'invalid_credentials' });
      const identityHash = app.get(IdentityKeyService).active(JSON.stringify(['c2-a-test', email])).hash;
      expect(await prisma.authAttemptEvent.findUnique({ where: { attemptId: row.requestId! } }))
        .toMatchObject({ tenantId: TENANT_A, identityHash, outcome: 'INVALID_CREDENTIALS', finalizedAt: expect.any(Date) });
      expect(JSON.stringify(row)).not.toContain(identityHash);
    }
    expect(await prisma.authAttemptEvent.findUnique({ where: { attemptId: successes[0]!.requestId! } }))
      .toMatchObject({ tenantId: TENANT_A, outcome: 'SUCCESS', finalizedAt: expect.any(Date) });

    collect(success.body.access_token);
    collect(success.body.refresh_token);
    const serialized = JSON.stringify([...successes, ...failedRows]);
    for (const secret of [PASSWORD, password, knownEmail, unknownEmail, session.refreshTokenHash,
      success.body.access_token, success.body.refresh_token]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it('rolls back both successful-login business and audit rows on a transaction failure', async () => {
    const where = { tenantId: TENANT_A, userId: ids.userMgrA };
    const auditWhere = { tenantId: TENANT_A, actorUserId: ids.userMgrA, action: 'auth.login.succeeded' };
    const before = await prisma.session.count({ where });
    const auditBefore = await prisma.auditLog.count({ where: auditWhere });
    const fault = failAfterAuditWrite('auth.login.succeeded');
    try {
      const failed = await api().post('/api/v1/auth/login')
        .set('X-Auth-Transport', 'web')
        .send({ company_code: 'c2-a-test', email: 'c2mgr-a@example.test', password: PASSWORD }).expect(500);
      expect(failed.headers['set-cookie']).toBeUndefined();
      expect(failed.body.access_token).toBeUndefined();
      expect(fault).toHaveBeenCalledTimes(1);
    } finally {
      fault.mockRestore();
    }
    expect(await prisma.session.count({ where })).toBe(before);
    expect(await prisma.auditLog.count({ where: auditWhere })).toBe(auditBefore);
  });

  it('§2 cookie attributes on login/refresh/logout-clear + Secure rule (localhost absent, non-localhost code-verified)', async () => {
    const { response, jar } = await webLogin('c2mgr-a@example.test');
    const refreshRaw = cookieRaw(response.headers['set-cookie'], 'refresh_token');
    const csrfRaw = cookieRaw(response.headers['set-cookie'], 'csrf_token');
    expect(refreshRaw).toBeDefined();
    expect(refreshRaw).toMatch(/HttpOnly/i);
    expect(refreshRaw).toMatch(/Path=\/api\/v1\/auth/i);
    expect(refreshRaw).toMatch(/SameSite=Lax/i);
    expect(refreshRaw).toMatch(/Max-Age=604800/i);
    expect(refreshRaw).not.toMatch(/Domain=/i);
    // Localhost harness over plain HTTP: Secure absent is CORRECT per secureCookie() (auth.transport.ts:59-63).
    expect(refreshRaw).not.toMatch(/;\s*Secure/i);
    expect(csrfRaw).toBeDefined();
    expect(csrfRaw).not.toMatch(/HttpOnly/i);
    expect(csrfRaw).toMatch(/Path=\/(?:;|$)/i);
    expect(csrfRaw).toMatch(/SameSite=Lax/i);
    expect(csrfRaw).toMatch(/Max-Age=604800/i);
    expect(csrfRaw).not.toMatch(/;\s*Secure/i);
    expect(response.body.refresh_token).toBeUndefined();

    const refreshed = await webRefresh(jar).expect(200);
    const refresh2Raw = cookieRaw(refreshed.headers['set-cookie'], 'refresh_token');
    expect(refresh2Raw).toMatch(/HttpOnly/i);
    expect(refresh2Raw).toMatch(/Path=\/api\/v1\/auth/i);
    expect(refresh2Raw).toMatch(/Expires=/i);
    expect(refresh2Raw).not.toMatch(/Max-Age=/i);
    expect(refreshed.body.refresh_token).toBeUndefined();

    // Secure rule code-verified via the exported serializer (not locally observable over plain HTTP localhost).
    const { webLoginCookies } = await import('../src/modules/sys/auth/auth.transport');
    const nonLocal = webLoginCookies({ headers: {}, hostname: 'hris.example.test', secure: false }, 'tok');
    expect(nonLocal.join('\n')).toMatch(/;\s*Secure/i);
    const localTls = webLoginCookies({ headers: {}, hostname: 'localhost', secure: true }, 'tok');
    expect(localTls.join('\n')).toMatch(/;\s*Secure/i);
    const localPlain = webLoginCookies({ headers: {}, hostname: '127.0.0.1' }, 'tok');
    expect(localPlain.join('\n')).not.toMatch(/;\s*Secure/i);
  });

  it('§2 refresh CSRF matrix (TC-AUTH-029/030): rejections leave family unchanged; Referer fallback + correct token succeed', async () => {
    const { jar, access } = await webLogin('c2sub-a@example.test');
    const familyId = familyFromAccess(access);
    const before = await sessionSnapshot(familyId);
    expect(before).toHaveLength(1);

    const negatives: Array<{ name: string; run: () => Promise<{ status: number; body: any; headers: any }> }> = [
      { name: 'missing Origin and Referer', run: () => webRefresh(jar, { origin: null }) },
      { name: 'foreign Origin', run: () => webRefresh(jar, { origin: 'https://evil.example.test' }) },
      { name: 'foreign Referer only', run: () => webRefresh(jar, { origin: null, referer: 'https://evil.example.test/phish' }) },
      { name: 'malformed Origin', run: () => webRefresh(jar, { origin: 'not-a-valid-origin' }) },
      { name: 'missing CSRF cookie (F1 omission probe)', run: () => webRefresh(jar, { omitCookies: ['csrf_token'], csrfHeader: null }) },
      { name: 'missing CSRF cookie with stale header', run: () => webRefresh(jar, { omitCookies: ['csrf_token'], csrfHeader: 'stale-csrf-value' }) },
      { name: 'missing x-csrf-token header', run: () => webRefresh(jar, { csrfHeader: null }) },
      { name: 'mismatched x-csrf-token header', run: () => webRefresh(jar, { csrfHeader: 'wrong-token-value' }) },
      { name: 'cookie/header value mismatch', run: () => webRefresh(jar, { cookieHeader: `refresh_token=${jar.get('refresh_token')!.value}; csrf_token=other-value`, csrfHeader: jar.get('csrf_token')!.value }) },
    ];
    for (const testCase of negatives) {
      const res = await testCase.run();
      expect({ case: testCase.name, status: res.status }).toEqual({ case: testCase.name, status: 403 });
      expect(res.body.code).toBe('AUTH_FORBIDDEN');
      expect(res.body.status).toBe(403);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(await sessionSnapshot(familyId)).toEqual(before);
    }

    // Referer fallback (no Origin): accepted per assertCsrf Origin ?? Referer (auth.transport.ts:124).
    const viaReferer = await webRefresh(jar, { origin: null, referer: 'http://127.0.0.1/login' }).expect(200);
    const successor = cookieValue(viaReferer.headers['set-cookie'], 'refresh_token');
    expect(successor).toBeTruthy();
    expect(await sessionSnapshot(familyId)).toHaveLength(2);

    // Grace recovery with predecessor cookie returns the same successor (D-057).
    const recovered = await webRefresh(jar).expect(200);
    expect(cookieValue(recovered.headers['set-cookie'], 'refresh_token')).toBe(successor);
    expect(await sessionSnapshot(familyId)).toHaveLength(2);
  });

  it('§2 F1 (RED expected): successful Web refresh must re-issue same-value CSRF cookie with Expires = successor expiry; jar-carried flow; omission cliff characterization', async () => {
    const { jar, access } = await webLogin('c2mgr-a@example.test');
    const familyId = familyFromAccess(access);
    const loginCsrf = jar.get('csrf_token')!.value;
    const loginRefresh = jar.get('refresh_token')!.value;

    const r1 = await webRefresh(jar).expect(200);
    const r1RefreshRaw = cookieRaw(r1.headers['set-cookie'], 'refresh_token');
    const r1CsrfRaw = cookieRaw(r1.headers['set-cookie'], 'csrf_token');
    const r1Csrf = cookieValue(r1.headers['set-cookie'], 'csrf_token');
    collect(cookieValue(r1.headers['set-cookie'], 'refresh_token'));
    // Post-fix invariants (SA memo) deferred to end of test so green flow evidence executes first (RED expected):
    // same CSRF value, Expires == refresh cookie Expires in same response.
    const redChecks: Array<() => void> = [
      () => expect(r1Csrf).toBe(loginCsrf),
      () => expect(r1CsrfRaw ?? '').toMatch(/Path=\/(?:;|$)/i),
      () => expect(r1CsrfRaw ?? '').not.toMatch(/HttpOnly/i),
      () => expect(cookieExpires(r1CsrfRaw)).toBe(cookieExpires(r1RefreshRaw)),
      () => expect(cookieExpires(r1CsrfRaw)).not.toBeNull(),
    ];

    // Browser-jar model: carry Set-Cookie forward. (Today jar still holds login CSRF within 7d, so this flow passes
    // but proves nothing about day-8 — SA invariant (b).)
    applyToJar(jar, r1.headers['set-cookie']);
    const successor1 = cookieValue(r1.headers['set-cookie'], 'refresh_token')!;
    const r2 = await webRefresh(jar).expect(200);
    applyToJar(jar, r2.headers['set-cookie']);
    expect(jar.get('csrf_token')?.value).toBe(loginCsrf);
    expect(jar.get('refresh_token')?.value).not.toBe(loginRefresh);

    // Day-8 boundary characterization: CSRF cookie expired/omitted from jar, refresh cookie still present
    // (renewed by pre-boundary refreshes), session still DB-eligible. Deterministic simulation by omission only.
    const rows = await prisma.session.findMany({ where: { familyId } });
    const eligible = rows.some((row) => !row.revokedAt && !row.rotatedAt && row.expiresAt > new Date() && row.absoluteExpiresAt > new Date());
    expect(eligible).toBe(true);
    const beforeOmission = await sessionSnapshot(familyId);
    const omitted = await webRefresh(jar, { omitCookies: ['csrf_token'], csrfHeader: null });
    observe('F1-omission', { status: omitted.status, code: omitted.body?.code ?? null, eligible, sessionsBefore: beforeOmission.length });
    expect(omitted.status).toBe(403);
    expect(omitted.body.code).toBe('AUTH_FORBIDDEN');
    expect(await sessionSnapshot(familyId)).toEqual(beforeOmission);

    // Grace recovery (D-057): same immediate successor committed for the presented predecessor, same CSRF value,
    // CSRF Expires unchanged (no extension). (S2 exists in jar from r2, but recovery of loginRefresh must return S1.)
    const recovery = await webRefresh(jar, { cookieHeader: `refresh_token=${loginRefresh}; csrf_token=${loginCsrf}`, csrfHeader: loginCsrf }).expect(200);
    const recoveredRefresh = cookieValue(recovery.headers['set-cookie'], 'refresh_token');
    expect(recoveredRefresh).toBe(successor1);
    const recCsrfRaw = cookieRaw(recovery.headers['set-cookie'], 'csrf_token');
    const recCsrf = cookieValue(recovery.headers['set-cookie'], 'csrf_token');
    redChecks.push(
      () => expect(recCsrf).toBe(loginCsrf),
      () => expect(cookieExpires(recCsrfRaw)).toBe(cookieExpires(r1CsrfRaw)),
      () => expect(recCsrfRaw ?? '').not.toBe(''),
    );
    for (const assertion of redChecks) assertion();
  });

  it('§2 F1(c) (RED expected): near absolute cap, CSRF Expires never exceeds absoluteExpiresAt and equals refresh Expires', async () => {
    const { jar, access } = await webLogin('c2mgr-a@example.test');
    const familyId = familyFromAccess(access);
    const absolute = new Date(Date.now() + 90 * 60_000);
    const sliding = new Date(Date.now() + 60 * 60_000);
    await prisma.session.updateMany({
      where: { familyId },
      data: { absoluteExpiresAt: absolute, expiresAt: sliding },
    });
    const res = await webRefresh(jar).expect(200);
    const refreshRaw = cookieRaw(res.headers['set-cookie'], 'refresh_token');
    const csrfRaw = cookieRaw(res.headers['set-cookie'], 'csrf_token');
    const csrfExp = cookieExpires(csrfRaw);
    const refreshExp = cookieExpires(refreshRaw);
    observe('F1-near-cap', { status: res.status, hasCsrfCookie: Boolean(csrfRaw), csrfExp, refreshExp, absoluteMs: absolute.getTime() });
    expect({
      hasCsrfCookie: Boolean(csrfRaw),
      csrfExpWithinCap: csrfExp !== null && csrfExp <= absolute.getTime(),
      csrfExpEqualsRefreshExp: csrfExp !== null && csrfExp === refreshExp,
    }).toEqual({ hasCsrfCookie: true, csrfExpWithinCap: true, csrfExpEqualsRefreshExp: true });
  });

  it('§2 F1(e): 503 AUTH_REFRESH_UNAVAILABLE on Web sets NO Set-Cookie at all and leaves family unchanged', async () => {
    const { jar, access } = await webLogin('c2sub-a@example.test');
    const familyId = familyFromAccess(access);
    const predecessor = jar.get('refresh_token')!.value;
    const csrf = jar.get('csrf_token')!.value;
    const r1 = await webRefresh(jar).expect(200);
    applyToJar(jar, r1.headers['set-cookie']);
    const successor = jar.get('refresh_token')!.value;
    collect(successor);
    const tip = await prisma.session.findFirst({ where: { familyId, rotatedAt: null } });
    expect(tip).toBeTruthy();
    const before = await sessionSnapshot(familyId);
    // Test-only DB manipulation: successor key version becomes unavailable (mirrors refresh-eligibility suite seam).
    await prisma.session.update({ where: { id: tip!.id }, data: { refreshDerivationKeyVersion: 99 } });
    try {
      const res = await webRefresh(jar, {
        cookieHeader: `refresh_token=${predecessor}; csrf_token=${csrf}`,
        csrfHeader: csrf,
      });
      observe('F1e-503', { status: res.status, code: (res.body as any)?.code ?? null, hasSetCookie: Boolean(res.headers['set-cookie']) });
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('AUTH_REFRESH_UNAVAILABLE');
      expect(res.body.access_token).toBeUndefined();
      expect(res.body.refresh_token).toBeUndefined();
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(await sessionSnapshot(familyId)).toEqual(before);
    } finally {
      await prisma.session.update({ where: { id: tip!.id }, data: { refreshDerivationKeyVersion: 1 } });
    }
    const recovered = await webRefresh(jar, {
      cookieHeader: `refresh_token=${predecessor}; csrf_token=${csrf}`,
      csrfHeader: csrf,
    }).expect(200);
    expect(cookieValue(recovered.headers['set-cookie'], 'refresh_token')).toBe(successor);
  });

  it('§2 logout CSRF matrix: rejections leave family usable and send no clearing headers; correct logout clears and revokes', async () => {
    const { jar, access } = await webLogin('c2sub-a@example.test');
    const familyId = familyFromAccess(access);
    const before = await sessionSnapshot(familyId);

    const missingOrigin = await webLogout(jar, access, { origin: null });
    expect(missingOrigin.status).toBe(403);
    expect(missingOrigin.body.code).toBe('AUTH_FORBIDDEN');
    expect(missingOrigin.headers['set-cookie']).toBeUndefined();

    const foreign = await webLogout(jar, access, { origin: 'https://evil.example.test' });
    expect(foreign.status).toBe(403);
    expect(foreign.headers['set-cookie']).toBeUndefined();

    const missingHeader = await webLogout(jar, access, { csrfHeader: null });
    expect(missingHeader.status).toBe(403);
    expect(missingHeader.headers['set-cookie']).toBeUndefined();
    expect(await sessionSnapshot(familyId)).toEqual(before);

    const ok = await webLogout(jar, access).expect(204);
    const raw = cookieValues(ok.headers['set-cookie']);
    const refreshClear = raw.find((r) => r.startsWith('refresh_token='));
    const csrfClear = raw.find((r) => r.startsWith('csrf_token='));
    expect(refreshClear).toMatch(/Path=\/api\/v1\/auth/i);
    expect(refreshClear).toMatch(/HttpOnly/i);
    expect(refreshClear).toMatch(/Max-Age=0/i);
    expect(csrfClear).toMatch(/Path=\/(?:;|$)/i);
    expect(csrfClear).not.toMatch(/HttpOnly/i);
    expect(csrfClear).toMatch(/Max-Age=0/i);
    const after = await sessionSnapshot(familyId);
    expect(after.every((row) => row.revokedAt !== null)).toBe(true);

    const followUp = await webRefresh(jar);
    expect(followUp.status).toBe(401);
    expect(followUp.body.code).toBe('AUTH_SESSION_REVOKED');
  });

  it('§2 F2 e2e (RED expected on clearing headers): injected revokeFamily failure must not clear cookies; family untouched; retry succeeds', async () => {
    const { jar, access } = await webLogin('c2mgr-a@example.test');
    const familyId = familyFromAccess(access);
    const before = await sessionSnapshot(familyId);
    const spy = jest.spyOn(AuthRepository.prototype, 'revokeFamily').mockRejectedValueOnce(new Error('qa-3c2 injected revoke failure'));
    let failed: Record<string, unknown> = {};
    try {
      const res = await webLogout(jar, access);
      const raw = cookieValues(res.headers['set-cookie']);
      failed = {
        status: res.status,
        code: (res.body as any)?.code ?? null,
        hasSetCookie: raw.length > 0,
        hasRefreshClear: raw.some((r) => r.startsWith('refresh_token=') && /Max-Age=0/i.test(r)),
        hasCsrfClear: raw.some((r) => r.startsWith('csrf_token=') && /Max-Age=0/i.test(r)),
      };
    } finally {
      spy.mockRestore();
    }
    const afterFailure = await sessionSnapshot(familyId);
    observe('F2-e2e', { ...failed, revokedAfterFailure: afterFailure.filter((r) => r.revokedAt).length, sessions: afterFailure.length });
    expect(afterFailure).toEqual(before);
    const meAfter = await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${access}`);
    expect(meAfter.status).toBe(200);
    // SA-approved invariant: failure propagates non-2xx with NO clearing headers (asserted after retry green path).
    expect(failed.status as number).toBeGreaterThanOrEqual(400);

    const retry = await webLogout(jar, access).expect(204);
    expect(cookieValues(retry.headers['set-cookie']).length).toBeGreaterThan(0);
    const afterRetry = await sessionSnapshot(familyId);
    expect(afterRetry.every((row) => row.revokedAt !== null)).toBe(true);
    expect(failed.hasSetCookie).toBe(false);
    expect(failed.hasRefreshClear).toBe(false);
    expect(failed.hasCsrfClear).toBe(false);
  });

  it('§2 F2 unit complement (RED expected): AuthController.logout must not call setHeader before revocation succeeds', async () => {
    const controller = new AuthController({
      logout: async () => { throw new Error('qa-3c2 injected revoke failure'); },
    } as never);
    const setHeader = jest.fn();
    const requestLike = {
      headers: { origin: 'http://127.0.0.1', cookie: 'csrf_token=unit-csrf', 'x-csrf-token': 'unit-csrf', host: '127.0.0.1' },
      hostname: '127.0.0.1',
    };
    await expect(
      controller.logout(
        { sub: ids.userMgrA, tid: TENANT_A, sid: 'unit-family' } as never,
        'web',
        requestLike as never,
        { setHeader } as never,
      ),
    ).rejects.toThrow('qa-3c2 injected revoke failure');
    observe('F2-unit', { setHeaderCalls: setHeader.mock.calls.length });
    expect(setHeader).not.toHaveBeenCalled();
  });

  it('commits logout for the live session and rolls back both audit and revocation on failure', async () => {
    const { jar, access } = await webLogin('c2mgr-a@example.test');
    const familyId = familyFromAccess(access);
    const refreshed = await webRefresh(jar).expect(200);
    applyToJar(jar, refreshed.headers['set-cookie']);
    const liveSession = await prisma.session.findFirstOrThrow({ where: { familyId, rotatedAt: null } });
    const auditWhere = { tenantId: TENANT_A, action: 'auth.logout', entityId: familyId };
    const before = await sessionSnapshot(familyId);
    expect(before).toHaveLength(2);
    const fault = failAfterAuditWrite('auth.logout');
    try {
      const failed = await webLogout(jar, refreshed.body.access_token).expect(500);
      expect(failed.headers['set-cookie']).toBeUndefined();
      expect(fault).toHaveBeenCalledTimes(1);
    } finally {
      fault.mockRestore();
    }
    expect(await sessionSnapshot(familyId)).toEqual(before);
    expect(await prisma.auditLog.count({ where: auditWhere })).toBe(0);

    await webLogout(jar, refreshed.body.access_token).expect(204);
    const after = await sessionSnapshot(familyId);
    expect(after).toHaveLength(2);
    expect(after.every((row) => row.revokedAt !== null)).toBe(true);
    const rows = await prisma.auditLog.findMany({ where: auditWhere });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorUserId: ids.userMgrA, actorType: 'USER', entityType: 'session_family' });
    expect(rows[0]!.metadata).toEqual({ reason: 'logout', sessionId: liveSession.id });
    const payload = JSON.stringify(rows);
    for (const secret of [refreshed.body.access_token, liveSession.refreshTokenHash,
      jar.get('refresh_token')!.value, jar.get('csrf_token')!.value, PASSWORD, 'c2mgr-a@example.test']) {
      expect(payload).not.toContain(secret);
    }
    await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${refreshed.body.access_token}`).expect(401);
  });

  it('§3 cross-tenant mutations (TC-TEN-021/022): A principals denied by direct B ids; B persisted state unchanged', async () => {
    const hrA = await loginAs('c2hr-a@example.test');
    const adminA = await loginAs('c2admin-a@example.test');
    const subBToken = await loginAs('c2sub-b@example.test', 'c2-b-test');

    const typeB = await api()
      .post('/api/v1/leave/types')
      .set('Authorization', `Bearer ${await loginAs('c2hr-b@example.test', 'c2-b-test')}`)
      .send({ name: 'Annual B', code: 'ANNUAL' })
      .expect(201);
    ids.leaveTypeB = typeB.body.id as string;
    const leaveB = await api()
      .post('/api/v1/leave/requests')
      .set('Authorization', `Bearer ${subBToken}`)
      .send({ leave_type_id: ids.leaveTypeB, start_date: '2026-05-04', end_date: '2026-05-05' })
      .expect(201);
    const leaveBId = leaveB.body.id as string;

    const snapshotB = async () =>
      tenantContext.runAsync({ tenantId: TENANT_B }, async () => {
      const employee = await prisma.employee.findFirst({ where: { id: ids.empSubB, tenantId: TENANT_B } });
      const contact = await prisma.emergencyContact.findFirst({ where: { id: ids.contactB, tenantId: TENANT_B } });
      const requestRow = await prisma.leaveRequest.findFirst({ where: { id: leaveBId, tenantId: TENANT_B } });
      const balance = await prisma.leaveBalance.findFirst({
        where: { tenantId: TENANT_B, employeeId: ids.empSubB, leaveTypeId: ids.leaveTypeB },
      });
      const ledger = balance
        ? await prisma.leaveBalanceTransaction.findMany({ where: { leaveBalanceId: balance.id }, orderBy: { createdAt: 'asc' } })
        : [];
      const holiday = await prisma.holiday.findFirst({ where: { id: ids.holidayB, tenantId: TENANT_B } });
      const location = await prisma.workLocation.findFirst({ where: { id: ids.locationB, tenantId: TENANT_B } });
      const userB = await prisma.user.findUnique({ where: { id: ids.userSubB } });
      return {
        employee: employee && {
          fullName: employee.fullName, status: employee.status, email: employee.email,
          phone: employee.phone, address: employee.address,
          updatedAt: employee.updatedAt.toISOString(), deactivatedAt: employee.deactivatedAt?.toISOString() ?? null,
        },
        contactExists: Boolean(contact),
        leave: requestRow && {
          status: requestRow.status, decidedAt: requestRow.decidedAt?.toISOString() ?? null,
          decidedByUserId: requestRow.decidedByUserId, approverEmployeeId: requestRow.approverEmployeeId,
          decisionNote: requestRow.decisionNote, cancelledAt: requestRow.cancelledAt?.toISOString() ?? null,
          updatedAt: requestRow.updatedAt.toISOString(),
        },
        balance: balance && {
          pending: Number(balance.pendingDays), used: Number(balance.usedDays), entitlement: Number(balance.entitlementDays),
        },
        ledgerKeys: ledger.map((row) => row.idempotencyKey).sort(),
        holiday: holiday && { name: holiday.name, date: holiday.holidayDate.toISOString() },
        location: location && {
          name: location.name, gpsRadiusM: location.gpsRadiusM,
          latitude: Number(location.latitude), longitude: Number(location.longitude),
          updatedAt: location.updatedAt.toISOString(),
        },
        auditCount: await prisma.auditLog.count({ where: { tenantId: TENANT_B } }),
        eventCount: await prisma.attendanceEvent.count({ where: { tenantId: TENANT_B } }),
        userB: userB && { passwordHash: userB.passwordHash, mustChangePassword: userB.mustChangePassword },
      };
      });
    const before = await snapshotB();
    expect(before.leave?.status).toBe('PENDING');
    expect(before.balance?.pending).toBe(2);
    expect(before.eventCount).toBeGreaterThanOrEqual(1);

    const attempts: Array<{ name: string; status: number; code: unknown }> = [];
    const record = (name: string, res: any) => attempts.push({ name, status: res.status, code: res.body?.code ?? null });

    record('employee PATCH name', await api().patch(`/api/v1/employees/${ids.empSubB}`).set('Authorization', `Bearer ${hrA}`).send({ full_name: 'Hacked B Name' }));
    record('employee PATCH status', await api().patch(`/api/v1/employees/${ids.empSubB}`).set('Authorization', `Bearer ${hrA}`).send({ status: 'RESIGNED' }));
    record('emergency-contact DELETE', await api().delete(`/api/v1/employees/${ids.empSubB}/emergency-contacts/${ids.contactB}`).set('Authorization', `Bearer ${adminA}`));
    record('leave approve', await api().post(`/api/v1/leave/requests/${leaveBId}/approve`).set('Authorization', `Bearer ${hrA}`).send({}));
    record('leave reject', await api().post(`/api/v1/leave/requests/${leaveBId}/reject`).set('Authorization', `Bearer ${hrA}`).send({}));
    record('leave cancel', await api().post(`/api/v1/leave/requests/${leaveBId}/cancel`).set('Authorization', `Bearer ${hrA}`).send({}));
    record('holiday DELETE', await api().delete(`/api/v1/holidays/${ids.holidayB}`).set('Authorization', `Bearer ${hrA}`));
    record('work-location PATCH', await api().patch(`/api/v1/work-locations/${ids.locationB}`).set('Authorization', `Bearer ${adminA}`).send({ name: 'Hacked B Office' }));
    record('attendance-policy PATCH', await api().patch(`/api/v1/work-locations/${ids.locationB}/attendance-policy`).set('Authorization', `Bearer ${adminA}`).send({ gps_radius_m: 5 }));
    record('password-reset cross-tenant', await api().post(`/api/v1/users/${ids.userSubB}/password-reset`).set('Authorization', `Bearer ${adminA}`).send({ temporary_password: TEMP_PASSWORD }));

    observe('§3-attempts', Object.fromEntries(attempts.map((a) => [a.name, `${a.status}:${String(a.code)}`])));
    for (const attempt of attempts) {
      expect({ name: attempt.name, status: attempt.status }).toEqual({ name: attempt.name, status: 404 });
    }
    expect(attempts.find((a) => a.name.startsWith('leave'))?.code).toBe('LEV_NOT_FOUND');
    expect(await snapshotB()).toEqual(before);
  });

  it('§4 leave approval rollback (TC-LEV-015 + TC-AUD-009 leave side): failure after balance change rolls back all; success commits business+audit', async () => {
    const hrA = await loginAs('c2hr-a@example.test');
    const typeRes = await api().post('/api/v1/leave/types').set('Authorization', `Bearer ${hrA}`).send({ name: 'Annual A', code: 'ANNUAL' }).expect(201);
    ids.leaveTypeA = typeRes.body.id as string;
    const subA = await loginAs('c2sub-a@example.test');
    const mgrA = await loginAs('c2mgr-a@example.test');
    const created = await api()
      .post('/api/v1/leave/requests')
      .set('Authorization', `Bearer ${subA}`)
      .send({ leave_type_id: ids.leaveTypeA, start_date: '2026-05-04', end_date: '2026-05-05' })
      .expect(201);
    const requestId = created.body.id as string;

    const balanceBefore = await asTenant(TENANT_A, () =>
      prisma.leaveBalance.findFirst({
        where: { tenantId: TENANT_A, employeeId: ids.empSubA, leaveTypeId: ids.leaveTypeA },
      }));
    expect(balanceBefore).toBeTruthy();
    const ledgerBefore = await asTenant(TENANT_A, () =>
      prisma.leaveBalanceTransaction.findMany({
        where: { leaveBalanceId: balanceBefore!.id }, orderBy: { createdAt: 'asc' },
      }));
    const auditBefore = await prisma.auditLog.count({
      where: { tenantId: TENANT_A, action: 'leave.request.approved', entityId: requestId },
    });
    expect(auditBefore).toBe(0);
    expect(Number(balanceBefore!.pendingDays)).toBe(2);
    expect(Number(balanceBefore!.usedDays)).toBe(0);

    // Test-only fault seam: AuditService.record is the final in-transaction write in LevService.decide()
    // (after balance/ledger/request updates, lev.service.ts:579-615). Failing it there is a failure
    // after the balance change and before commit, at the real transaction boundary. No prod code changed.
    const spy = jest.spyOn(AuditService.prototype, 'record').mockRejectedValueOnce(new Error('qa-3c2 injected audit failure'));
    let failedStatus = 0;
    try {
      const res = await api().post(`/api/v1/leave/requests/${requestId}/approve`).set('Authorization', `Bearer ${mgrA}`).send({});
      failedStatus = res.status;
    } finally {
      spy.mockRestore();
    }
    observe('§4-leave-rollback', { failedStatus });
    expect(failedStatus).toBeGreaterThanOrEqual(400);

    const requestAfter = await asTenant(TENANT_A, () =>
      prisma.leaveRequest.findFirst({ where: { id: requestId, tenantId: TENANT_A } }));
    expect(requestAfter?.status).toBe('PENDING');
    expect(requestAfter?.decidedAt).toBeNull();
    const balanceAfter = await asTenant(TENANT_A, () =>
      prisma.leaveBalance.findFirst({ where: { id: balanceBefore!.id, tenantId: TENANT_A } }));
    expect(Number(balanceAfter!.pendingDays)).toBe(2);
    expect(Number(balanceAfter!.usedDays)).toBe(0);
    const ledgerAfter = await asTenant(TENANT_A, () =>
      prisma.leaveBalanceTransaction.findMany({
        where: { leaveBalanceId: balanceBefore!.id }, orderBy: { createdAt: 'asc' },
      }));
    expect(ledgerAfter.map((r) => r.idempotencyKey)).toEqual(ledgerBefore.map((r) => r.idempotencyKey));
    expect(await prisma.auditLog.count({
      where: { tenantId: TENANT_A, action: 'leave.request.approved', entityId: requestId },
    })).toBe(0);

    // TC-AUD-002: client-supplied attribution cannot replace the authenticated actor.
    const ok = await api().post(`/api/v1/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${mgrA}`)
      .set('X-Actor-User-Id', ids.userMgrB)
      .send({}).expect(200);
    expect(ok.body.status).toBe('APPROVED');
    const balanceOk = await asTenant(TENANT_A, () =>
      prisma.leaveBalance.findFirst({ where: { id: balanceBefore!.id, tenantId: TENANT_A } }));
    expect(Number(balanceOk!.pendingDays)).toBe(0);
    expect(Number(balanceOk!.usedDays)).toBe(2);
    const auditRows = await prisma.auditLog.findMany({
      where: { tenantId: TENANT_A, action: 'leave.request.approved', entityId: requestId },
    });
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]!.actorUserId).toBe(ids.userMgrA);
    expect(auditRows[0]!.actorType).toBe('USER');
  });

  it('§4 attendance clock rollback: DB trigger fault inside recordEvent transaction leaves no partial event/day/audit; recovery commits', async () => {
    const mgrA = await loginAs('c2mgr-a@example.test');
    const auditBefore = await prisma.auditLog.count({ where: { tenantId: TENANT_A } });
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION qa_3c2_fail_attendance_day() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa-3c2 injected attendance day failure'; END $$`);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER qa_3c2_fail_attendance_day_insert
      BEFORE INSERT ON attendance_days FOR EACH ROW EXECUTE FUNCTION qa_3c2_fail_attendance_day()`);
    let failedStatus = 0;
    try {
      const res = await clock(mgrA, { latitude: -6.2, longitude: 106.8, accuracy_m: 20 }, 'qa3c2-att-fault-001');
      failedStatus = res.status;
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS qa_3c2_fail_attendance_day_insert ON attendance_days');
      await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS qa_3c2_fail_attendance_day()');
    }
    observe('§4-attendance-rollback', { failedStatus });
    expect(failedStatus).toBeGreaterThanOrEqual(400);
    expect(await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.count({ where: { tenantId: TENANT_A, employeeId: ids.empMgrA, idempotencyKey: 'qa3c2-att-fault-001' } }))).toBe(0);
    expect(await asTenant(TENANT_A, () =>
      prisma.attendanceDay.count({ where: { tenantId: TENANT_A, employeeId: ids.empMgrA } }))).toBe(0);
    expect(await prisma.auditLog.count({ where: { tenantId: TENANT_A } })).toBe(auditBefore);

    const ok = await clock(mgrA, { latitude: -6.2, longitude: 106.8, accuracy_m: 20 }, 'qa3c2-att-recovery-01').expect(201);
    ids.attEventMgrA = ok.body.id as string;
    expect(await asTenant(TENANT_A, () =>
      prisma.attendanceDay.count({ where: { tenantId: TENANT_A, employeeId: ids.empMgrA } }))).toBe(1);
  });

  it('§4 TC-AUD-009 attendance commit-side: successful clock commits event+day atomically (no attendance audit row required by SA ruling)', async () => {
    const rows = await prisma.auditLog.findMany({ where: { tenantId: TENANT_A, entityId: ids.attEventMgrA } });
    observe('TC-AUD-009-att-commit', { auditRowsForEvent: rows.length, eventIdPresent: Boolean(ids.attEventMgrA) });
    // SA ruling (Batch 3C.2 §5): SECURITY §8/BACKEND §5.4/DATABASE §9 do not require audit rows for attendance clock;
    // attendance_events is the append-only record (D-006). Purge is the audited action (counts-only). Atomicity proven by rollback test above.
    expect(rows.length).toBe(0);
    expect(await asTenant(TENANT_A, () => prisma.attendanceEvent.count({ where: { id: ids.attEventMgrA, tenantId: TENANT_A } }))).toBe(1);
  });

  it('§5 TC-AUTH-011/TC-AUD-004 reset: temporary password never returned, audit row attributed and secret-free', async () => {
    const adminA = await loginAs('c2admin-a@example.test');
    const res = await api()
      .post(`/api/v1/users/${ids.userResetA}/password-reset`)
      .set('Authorization', `Bearer ${adminA}`)
      .send({ temporary_password: TEMP_PASSWORD, reason: 'reset-marker-reason' });
    expect(res.status).toBe(204);
    expect(res.text ?? '').toBe('');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(res.headers)).not.toContain(TEMP_PASSWORD);
    collect(res.headers['set-cookie'] as never);

    const user = await prisma.user.findUnique({ where: { id: ids.userResetA } });
    expect(user?.passwordHash.startsWith('$argon2')).toBe(true);
    expect(user?.passwordHash).not.toContain(TEMP_PASSWORD);
    expect(user?.mustChangePassword).toBe(true);

    const rows = await prisma.auditLog.findMany({
      where: { tenantId: TENANT_A, action: 'auth.password.reset', entityId: ids.userResetA },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actorUserId).toBe(ids.userAdminA);
    expect(rows[0]!.actorType).toBe('USER');
    const serialized = JSON.stringify(rows[0]);
    expect(serialized).not.toContain(TEMP_PASSWORD);
    expect(serialized).not.toContain(user!.passwordHash);
    expect(serialized).not.toContain(PASSWORD);
    expect((rows[0]!.metadata as any)?.reason).toBe('reset-marker-reason');

    const relogin = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: 'c2-a-test', email: 'c2reset-a@example.test', password: TEMP_PASSWORD })
      .expect(200);
    expect(relogin.body.must_change_password).toBe(true);
    collect(relogin.body.access_token);
    collect(relogin.body.refresh_token);
  });

  it('§5 TC-AUTH-052 (KI-018): audits exactly the other revoked families and rolls back on failure', async () => {
    const where = { id: ids.userPwA };
    const userBefore = await prisma.user.findUniqueOrThrow({ where });
    const email = 'c2pw-a@example.test';
    const current = await webLogin(email);
    const other = await webLogin(email);
    const secondOther = await webLogin(email);
    const revoked = await webLogin(email);
    await webLogout(revoked.jar, revoked.access).expect(204);
    const refresh = await webRefresh(other.jar).expect(200);
    applyToJar(other.jar, refresh.headers['set-cookie']);
    collect(refresh.body.access_token);
    collect(other.jar.get('refresh_token')!.value);
    const currentId = familyFromAccess(current.access);
    const revokedId = familyFromAccess(revoked.access);
    const expectedFamilies = [other.access, secondOther.access].map(familyFromAccess).sort();
    const allFamilies = [currentId, revokedId, ...expectedFamilies];
    const sessionsBefore = await Promise.all(allFamilies.map(sessionSnapshot));
    expect(sessionsBefore[2]!.length + sessionsBefore[3]!.length).toBe(3);
    const auditWhere = {
      tenantId: TENANT_A, actorUserId: ids.userPwA,
      action: { in: ['auth.password.changed', 'auth.session.revoked'] },
    };
    const change = () => api().post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${current.access}`)
      .send({ current_password: PASSWORD, new_password: NEW_PASSWORD });
    const fault = failAfterAuditWrite('auth.password.changed');
    try {
      await change().expect(500);
      expect(fault).toHaveBeenCalledTimes(3);
    } finally {
      fault.mockRestore();
    }
    expect(await prisma.user.findUniqueOrThrow({ where })).toEqual(userBefore);
    expect(await Promise.all(allFamilies.map(sessionSnapshot))).toEqual(sessionsBefore);
    expect(await prisma.auditLog.count({ where: auditWhere })).toBe(0);

    const changed = await change().expect(204);
    expect(changed.text ?? '').toBe('');
    expect(await sessionSnapshot(currentId)).toEqual(sessionsBefore[0]);
    expect(await sessionSnapshot(revokedId)).toEqual(sessionsBefore[1]);
    for (const familyId of expectedFamilies) {
      const rows = await sessionSnapshot(familyId);
      expect(rows).not.toHaveLength(0);
      expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
    }
    await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${current.access}`).expect(200);

    const rows = await prisma.auditLog.findMany({ where: auditWhere });
    expect(rows).toHaveLength(3);
    const password = rows.find(({ action }) => action === 'auth.password.changed')!;
    expect(password).toMatchObject({
      actorType: 'USER', actorUserId: ids.userPwA, tenantId: TENANT_A,
      entityId: ids.userPwA, entityType: 'user', requestId: expect.any(String),
    });
    expect(password.metadata).toEqual({ forced: false, revokedFamilyCount: 2, reason: 'password_changed' });
    const revocations = rows.filter(({ action }) => action === 'auth.session.revoked');
    expect(revocations.map(({ entityId }) => entityId).sort()).toEqual(expectedFamilies);
    for (const row of revocations) {
      expect(row).toMatchObject({
        actorType: 'USER', actorUserId: ids.userPwA, tenantId: TENANT_A,
        entityType: 'session_family', requestId: password.requestId,
      });
      expect(row.metadata).toEqual({ reason: 'password_changed' });
    }
    const userAfter = await prisma.user.findUniqueOrThrow({ where });
    expect(userAfter.passwordHash).not.toBe(userBefore.passwordHash);
    collect(userBefore.passwordHash);
    collect(userAfter.passwordHash);
    const serialized = JSON.stringify(rows);
    for (const secret of [PASSWORD, NEW_PASSWORD, email, ...collectedSecrets]) {
      expect(serialized).not.toContain(secret);
    }
    const logs = logChunks.join('\n');
    for (const secret of [PASSWORD, NEW_PASSWORD, userBefore.passwordHash, userAfter.passwordHash]) {
      expect(logs).not.toContain(secret);
    }
  });

  it('§5 TC-AUD-004/005/006 flows + captured-log secrecy: login, clock, leave create/decide, employee update emit no secrets in audit/logs', async () => {
    // Login (web): refresh token only in cookie, never JSON body.
    const web = await webLogin('c2sub-a@example.test');
    expect(web.response.body.refresh_token).toBeUndefined();
    // Api login: tokens in body by design (mobile/api transport); secrecy assertions below cover audit+logs, not this body.
    const apiLogin = await api().post('/api/v1/auth/login').send({ company_code: 'c2-a-test', email: 'c2sub-a@example.test', password: PASSWORD }).expect(200);
    collect(apiLogin.body.access_token); collect(apiLogin.body.refresh_token);
    const subToken = apiLogin.body.access_token as string;

    const clockRes = await clock(subToken, { latitude: GPS_LAT, longitude: GPS_LON, accuracy_m: 17 }, 'qa3c2-att-sensitive-01').expect(201);
    expect(clockRes.body.id).toBeTruthy();

    const leave = await api()
      .post('/api/v1/leave/requests')
      .set('Authorization', `Bearer ${subToken}`)
      .send({ leave_type_id: ids.leaveTypeA, start_date: '2026-06-01', end_date: '2026-06-02', reason: LEAVE_REASON_MARKER })
      .expect(201);
    const mgrToken = await loginAs('c2mgr-a@example.test');
    const decided = await api()
      .post(`/api/v1/leave/requests/${leave.body.id}/approve`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({ note: DECISION_NOTE_MARKER })
      .expect(200);
    expect(decided.body.status).toBe('APPROVED');

    const hrToken = await loginAs('c2hr-a@example.test');
    const patched = await api()
      .patch(`/api/v1/employees/${ids.empSubA}`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ address: ADDRESS_MARKER, phone: PHONE_MARKER })
      .expect(200);
    expect(patched.body.address).toBe(ADDRESS_MARKER);

    const rows = await prisma.auditLog.findMany({ where: { tenantId: TENANT_A } });
    const serialized = JSON.stringify(rows);
    const hashes: string[] = [];
    for (const userId of [ids.userSubA, ids.userMgrA, ids.userHrA, ids.userAdminA, ids.userPwA, ids.userResetA]) {
      const u = await prisma.user.findUnique({ where: { id: userId } });
      if (u?.passwordHash) hashes.push(u.passwordHash);
    }
    const forbidden = [
      PASSWORD, TEMP_PASSWORD, NEW_PASSWORD,
      LEAVE_REASON_MARKER, DECISION_NOTE_MARKER, ADDRESS_MARKER, PHONE_MARKER,
      String(GPS_LAT), String(GPS_LON),
      ...hashes, ...collectedSecrets,
    ].filter((v) => typeof v === 'string' && v.length >= 8);
    for (const marker of forbidden) {
      expect(serialized.includes(marker)).toBe(false);
    }
    expect(serialized).not.toContain('"latitude"');
    expect(serialized).not.toContain('"longitude"');
    expect(serialized).not.toContain('"accuracy"');
    expect(serialized).not.toContain('"distance"');
    // Leave flows recorded audit attribution without free-text copying (reason/note live only on the request row):
    const submitted = rows.filter((r) => r.action === 'leave.request.submitted' && r.entityId === leave.body.id);
    const approved = rows.filter((r) => r.action === 'leave.request.approved' && r.entityId === leave.body.id);
    expect(submitted).toHaveLength(1);
    expect(approved).toHaveLength(1);
    expect(approved[0]!.actorUserId).toBe(ids.userMgrA);

    // Captured in-process logs (Nest Logger + console spies): self-check capture is live, then secrecy.
    expect(logChunks.length).toBeGreaterThan(0);
    const joinedLogs = logChunks.join('\n');
    for (const marker of forbidden) {
      expect(joinedLogs.includes(marker)).toBe(false);
    }
    observe('§5-log-capture', { chunks: logChunks.length, auditRowsTenantA: rows.length });
  });

  it('TC-AUD-002 SYSTEM writer (end-to-end): attendance retention purge persists SYSTEM/null-actor/platform row', async () => {
    // Real writer path: aged precise-location DB row -> AttendanceRetentionService.purgeLocationData()
    // -> raw UPDATE nulling GPS -> AuditService.record inside the writer (not a direct AuditService call).
    const retention = app.get(AttendanceRetentionService);
    const aged = new Date(Date.now() - 200 * 86_400_000);
    const event = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.create({
        data: {
          tenantId: TENANT_A,
          employeeId: ids.empMgrA,
          type: 'IN',
          occurredAt: aged,
          source: 'GPS',
          latitude: GPS_LAT,
          longitude: GPS_LON,
          accuracyM: 17,
          workLocationId: ids.locationA,
          idempotencyKey: 'qa3c2-aud002-aged-001',
        },
      }));
    const removed = await retention.purgeLocationData(90);
    expect(removed).toBeGreaterThanOrEqual(1);

    const after = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.findFirst({ where: { id: event.id, tenantId: TENANT_A } }));
    expect(after?.latitude).toBeNull();
    expect(after?.longitude).toBeNull();
    expect(after?.accuracyM).toBeNull();

    // Exact action string from att.retention.ts purgeLocationData (tenantId: null platform action).
    const rows = await prisma.auditLog.findMany({
      where: { action: 'system.attendance.location_purge' },
      orderBy: { createdAt: 'desc' },
    });
    expect(rows.length).toBeGreaterThanOrEqual(1);
    const row = rows[0]!;
    observe('TC-AUD-002', {
      action: row.action,
      actorType: row.actorType,
      actorUserId: row.actorUserId,
      tenantId: row.tenantId,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadata,
      removed,
    });
    expect(row.actorType).toBe('SYSTEM');
    expect(row.actorUserId).toBeNull();
    expect(row.tenantId).toBeNull();
    expect(row.entityType).toBe('attendance_event');
    expect((row.metadata as { count?: number } | null)?.count).toBe(removed);
    const serialized = JSON.stringify(row);
    expect(serialized).not.toContain(String(GPS_LAT));
    expect(serialized).not.toContain(String(GPS_LON));
  });
});
