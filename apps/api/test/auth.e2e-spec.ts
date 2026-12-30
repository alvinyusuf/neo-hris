process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash as argon2Hash } from '@node-rs/argon2';
import { createHash, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { AuthAttemptService } from '../src/modules/sys/auth/auth-attempt.service';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { IdentityKeyService } from '../src/modules/sys/auth/identity-key.service';
import { IpThrottleService } from '../src/modules/sys/auth/ip-throttle.service';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';

// Safety guard: this suite creates and deletes auth data. It must never run
// against the development database.
if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const TENANT_A = '51515151-5151-5151-5151-515151515151';
const TENANT_B = '52525252-5252-5252-5252-525252525252';
const TENANT_SUSPENDED = '53535353-5353-5353-5353-535353535353';
const USER_A = '61616161-6161-6161-6161-616161616161';
const USER_B = '62626262-6262-6262-6262-626262626262';
const USER_SUSPENDED = '63636363-6363-6363-6363-636363636363';
const USER_PASSWORD = '64646464-6464-6464-6464-646464646464';
const USER_FORCED = '65656565-6565-6565-6565-656565656565';

const PASSWORD = 'CorrectHorseBatteryStaple!';
const PASSWORD_B = 'AnotherCorrectHorseStaple!';
const NEW_PASSWORD = 'BrandNewCorrectHorseStaple!';
const SHARED_EMAIL = 'shared@example.test';
const PASSWORD_EMAIL = 'password@example.test';
const FORCED_EMAIL = 'forced@example.test';

const TENANT_IDS = [TENANT_A, TENANT_B, TENANT_SUSPENDED];

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
}

describe('SYS-001 authentication core (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let attempts: AuthAttemptService;
  let tenantContext: TenantContext;

  const api = () => {
    const agent = request(app.getHttpServer());
    const withTransport = <T extends { set(field: string, value: string): T }>(test: T): T =>
      test.set('X-Auth-Transport', 'api');
    return {
      get: (path: string) => withTransport(agent.get(path)),
      post: (path: string) => withTransport(agent.post(path)),
      patch: (path: string) => withTransport(agent.patch(path)),
      delete: (path: string) => withTransport(agent.delete(path)),
    };
  };
  const login = (body: Record<string, unknown>) => api().post('/api/v1/auth/login').send(body);
  const refresh = (refreshToken: string) =>
    api().post('/api/v1/auth/refresh').send({ refresh_token: refreshToken });

  const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
  const cookieValue = (
    setCookie: string[] | string | undefined,
    name: string,
  ): string | undefined => {
    const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
    for (const value of values) {
      const [pair] = value.split(';');
      const [key, ...rest] = (pair ?? '').split('=');
      if (key === name) {
        return rest.join('=');
      }
    }
    return undefined;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.ipRateLimit.deleteMany();
    attempts = app.get(AuthAttemptService);
    tenantContext = app.get(TenantContext);

    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    const [hashA, hashB] = await Promise.all([
      argon2Hash(PASSWORD, ARGON2_OPTIONS),
      argon2Hash(PASSWORD_B, ARGON2_OPTIONS),
    ]);

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Auth A', companyCode: 'auth-a-test' },
        { id: TENANT_B, name: 'Auth B', companyCode: 'auth-b-test' },
        { id: TENANT_SUSPENDED, name: 'Auth Suspended', companyCode: 'auth-susp-test', status: 'SUSPENDED' },
      ],
    });

    const employee = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'AUTH-001',
          fullName: 'Auth Employee',
          joinDate: new Date('2026-01-01'),
        },
      }),
    );
    await prisma.user.createMany({
      data: [
        { id: USER_A, tenantId: TENANT_A, email: SHARED_EMAIL, passwordHash: hashA, employeeId: employee.id },
        { id: USER_B, tenantId: TENANT_B, email: SHARED_EMAIL, passwordHash: hashB },
        { id: USER_SUSPENDED, tenantId: TENANT_SUSPENDED, email: 'suspended@example.test', passwordHash: hashA },
        { id: USER_PASSWORD, tenantId: TENANT_A, email: PASSWORD_EMAIL, passwordHash: hashA },
        { id: USER_FORCED, tenantId: TENANT_A, email: FORCED_EMAIL, passwordHash: hashA, mustChangePassword: true },
      ],
    });
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await app.close();
  });

  it('returns 400 COMPANY_CODE_REQUIRED when company_code is missing', async () => {
    const response = await login({ email: SHARED_EMAIL, password: PASSWORD }).expect(400);
    expect(response.body.code).toBe('COMPANY_CODE_REQUIRED');
  });

  it('returns 400 BAD_REQUEST for a malformed company_code', async () => {
    const response = await login({
      company_code: 'bad code',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(400);
    expect(response.body.code).toBe('BAD_REQUEST');
  });

  it('returns 422 VALIDATION_FAILED for a malformed email', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: 'not-an-email',
      password: PASSWORD,
    }).expect(422);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('returns the generic 401 for an unknown tenant', async () => {
    const response = await login({
      company_code: 'unknown-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(401);
    expect(response.body.code).toBe('AUTH_INVALID_CREDENTIALS');
  });

  it('returns the generic 401 for an unknown email', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: 'nobody@example.test',
      password: PASSWORD,
    }).expect(401);
    expect(response.body.code).toBe('AUTH_INVALID_CREDENTIALS');
  });

  it('returns the generic 401 for a wrong password', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: 'WrongPassword!123',
    }).expect(401);
    expect(response.body.code).toBe('AUTH_INVALID_CREDENTIALS');
  });

  it('resolves accounts within the company_code tenant only', async () => {
    await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD_B,
    }).expect(401);

    const ok = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const body = ok.body as TokenResponse;
    const session = await prisma.session.findFirst({
      where: { refreshTokenHash: sha256(body.refresh_token!) },
    });
    expect(session?.tenantId).toBe(TENANT_A);
    expect(session?.userId).toBe(USER_A);
  });

  it('rejects a suspended tenant only after valid credentials', async () => {
    const wrong = await login({
      company_code: 'auth-susp-test',
      email: 'suspended@example.test',
      password: 'WrongPassword!123',
    }).expect(401);
    expect(wrong.body.code).toBe('AUTH_INVALID_CREDENTIALS');

    const correct = await login({
      company_code: 'auth-susp-test',
      email: 'suspended@example.test',
      password: PASSWORD,
    }).expect(403);
    expect(correct.body.code).toBe('AUTH_ACCOUNT_DISABLED');
  });

  it('logs in an active tenant and stores only the refresh hash', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const body = response.body as TokenResponse;
    expect(body.access_token).toBeTruthy();
    expect(body.refresh_token).toBeTruthy();

    const stored = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(body.refresh_token!) },
    });
    expect(stored).not.toBeNull();
    expect(stored?.refreshTokenHash).not.toBe(body.refresh_token);
    expect(stored?.absoluteExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('validates the access JWT on /auth/me', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const body = response.body as TokenResponse;

    const me = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);
    expect(me.body).toMatchObject({ user_id: USER_A, tenant_id: TENANT_A });
    expect(me.body.permissions).toContain('employee:read:own');
    expect(me.body.employee).toMatchObject({ full_name: 'Auth Employee' });

    const invalid = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-token')
      .expect(401);
    expect(invalid.body.code).toBe('AUTH_UNAUTHENTICATED');
  });

  it('rotates refresh tokens and chains the family', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;

    const rotated = await refresh(firstBody.refresh_token!).expect(200);
    const rotatedBody = rotated.body as TokenResponse;
    expect(rotatedBody.refresh_token).toBeTruthy();
    expect(rotatedBody.refresh_token).not.toBe(firstBody.refresh_token);

    const oldRow = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(firstBody.refresh_token!) },
    });
    const newRow = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(rotatedBody.refresh_token!) },
    });
    expect(oldRow?.rotatedAt).not.toBeNull();
    expect(oldRow?.replacedBySessionId).toBe(newRow?.id);
    expect(newRow?.familyId).toBe(oldRow?.familyId);
    expect(newRow?.absoluteExpiresAt.toISOString()).toBe(oldRow?.absoluteExpiresAt.toISOString());
  });

  it('returns a successor access token inside the 30-second grace window', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;
    await refresh(firstBody.refresh_token!).expect(200);

    const grace = await refresh(firstBody.refresh_token!).expect(200);
    const graceBody = grace.body as TokenResponse;
    expect(graceBody.access_token).toBeTruthy();
    // A retrying client must receive a usable refresh token, not just an access token.
    expect(graceBody.refresh_token).toBeTruthy();

    const oldRow = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(firstBody.refresh_token!) },
    });
    const family = await prisma.session.findMany({ where: { familyId: oldRow!.familyId } });
    expect(family.some((row) => row.revokedAt !== null)).toBe(false);
    expect(family.filter((row) => row.rotatedAt === null)).toHaveLength(1);
  });

  it('detects reuse outside the grace window and revokes the family', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;
    const rotated = await refresh(firstBody.refresh_token!).expect(200);
    const rotatedBody = rotated.body as TokenResponse;

    const oldRow = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(firstBody.refresh_token!) },
    });
    await prisma.session.update({
      where: { id: oldRow!.id },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });

    const reused = await refresh(firstBody.refresh_token!).expect(401);
    expect(reused.body.code).toBe('AUTH_TOKEN_REUSED');

    const family = await prisma.session.findMany({ where: { familyId: oldRow!.familyId } });
    expect(family.every((row) => row.revokedAt !== null)).toBe(true);
    await refresh(rotatedBody.refresh_token!).expect(401);
  });

  it('refuses refresh after the absolute session expiry', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;
    const row = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(firstBody.refresh_token!) },
    });
    await prisma.session.update({
      where: { id: row!.id },
      data: { absoluteExpiresAt: new Date(Date.now() - 1000) },
    });

    const response = await refresh(firstBody.refresh_token!).expect(401);
    expect(response.body.code).toBe('AUTH_SESSION_REVOKED');

    const family = await prisma.session.findMany({ where: { familyId: row!.familyId } });
    expect(family.every((session) => session.revokedAt !== null)).toBe(true);
  });

  it('revokes the family on logout', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;

    await api()
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${firstBody.access_token}`)
      .expect(204);

    const response = await refresh(firstBody.refresh_token!).expect(401);
    expect(response.body.code).toBe('AUTH_SESSION_REVOKED');
  });

  it('does not double-rotate under concurrent refresh', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;

    const responses = await Promise.all([
      refresh(firstBody.refresh_token!),
      refresh(firstBody.refresh_token!),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 200]);

    const oldRow = await prisma.session.findUnique({
      where: { refreshTokenHash: sha256(firstBody.refresh_token!) },
    });
    const family = await prisma.session.findMany({ where: { familyId: oldRow!.familyId } });
    const winner = responses[0]!.body as TokenResponse;
    const retry = responses[1]!.body as TokenResponse;
    expect(winner.refresh_token).toEqual(expect.any(String));
    expect(retry.refresh_token === winner.refresh_token).toBe(true);
    const jwt = app.get(JwtService);
    for (const { access_token } of [winner, retry]) {
      expect((await jwt.verifyAsync(access_token)).sid).toBe(oldRow!.familyId);
    }
    expect(family).toHaveLength(2);
    expect(family.every((row) => row.revokedAt === null)).toBe(true);
    expect(family.every((row) =>
      row.absoluteExpiresAt.getTime() === oldRow!.absoluteExpiresAt.getTime(),
    )).toBe(true);
    const tips = family.filter((row) => row.rotatedAt === null);
    expect(tips).toHaveLength(1);
    expect(tips[0]?.id).toBe(oldRow!.replacedBySessionId);
    expect(tips[0]?.refreshTokenHash === sha256(winner.refresh_token!)).toBe(true);
  });

  it('returns null employee identity for a user without an employee record', async () => {
    const response = await login({
      company_code: 'auth-b-test',
      email: SHARED_EMAIL,
      password: PASSWORD_B,
    }).expect(200);
    const body = response.body as TokenResponse;

    const me = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);
    expect(me.body.employee).toBeNull();
  });

  it('denies an unknown persisted role through the permission guard', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    await prisma.user.update({ where: { id: USER_A }, data: { role: 'SUPER_ADMIN' } });
    try {
      const response = await api()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${(first.body as TokenResponse).access_token}`)
        .expect(403);
      expect(response.body.code).toBe('AUTH_FORBIDDEN');
    } finally {
      await prisma.user.update({ where: { id: USER_A }, data: { role: 'EMPLOYEE' } });
    }
  });

  it('rejects a wrong current password and a weak new password', async () => {
    const session = await login({
      company_code: 'auth-a-test',
      email: PASSWORD_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const access = (session.body as TokenResponse).access_token;

    const wrong = await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({ current_password: 'WrongPassword!123', new_password: NEW_PASSWORD })
      .expect(401);
    expect(wrong.body.code).toBe('AUTH_INVALID_CREDENTIALS');

    const weak = await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({ current_password: PASSWORD, new_password: 'short' })
      .expect(400);
    expect(weak.body.code).toBe('AUTH_PASSWORD_POLICY');
  });

  it('changes the password, preserves the current family, and revokes other families', async () => {
    const first = await login({
      company_code: 'auth-a-test',
      email: PASSWORD_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const second = await login({
      company_code: 'auth-a-test',
      email: PASSWORD_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const firstBody = first.body as TokenResponse;
    const secondBody = second.body as TokenResponse;

    await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${firstBody.access_token}`)
      .send({ current_password: PASSWORD, new_password: NEW_PASSWORD })
      .expect(204);

    await refresh(secondBody.refresh_token!).expect(401);
    await refresh(firstBody.refresh_token!).expect(200);
    await login({
      company_code: 'auth-a-test',
      email: PASSWORD_EMAIL,
      password: NEW_PASSWORD,
    }).expect(200);
    await login({
      company_code: 'auth-a-test',
      email: PASSWORD_EMAIL,
      password: PASSWORD,
    }).expect(401);
  });

  it('restricts a forced-change session until the password is changed', async () => {
    const response = await login({
      company_code: 'auth-a-test',
      email: FORCED_EMAIL,
      password: PASSWORD,
    }).expect(200);
    const body = response.body as TokenResponse & { must_change_password: boolean };
    expect(body.must_change_password).toBe(true);

    const blocked = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(403);
    expect(blocked.body.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

    await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${body.access_token}`)
      .send({ current_password: PASSWORD, new_password: NEW_PASSWORD })
      .expect(204);

    await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);
  });

  it('enforces the approved attempt thresholds through the durable ledger', async () => {
    const body = {
      company_code: 'auth-a-test',
      email: 'lockout@example.test',
      password: 'WrongPassword!123',
    };

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await login(body).expect(401);
    }
    for (let attempt = 6; attempt <= 10; attempt += 1) {
      await login(body).expect(429);
    }
    const locked = await login(body).expect(429);
    expect(locked.headers['retry-after']).toBeDefined();
  });

  it('requires an explicit supported transport header', async () => {
    const missing = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ company_code: 'auth-a-test', email: SHARED_EMAIL, password: PASSWORD });
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('BAD_REQUEST');

    const unsupported = await api()
      .post('/api/v1/auth/login')
      .set('X-Auth-Transport', 'browser')
      .send({ company_code: 'auth-a-test', email: SHARED_EMAIL, password: PASSWORD });
    expect(unsupported.status).toBe(400);
    expect(unsupported.body.code).toBe('BAD_REQUEST');
  });

  it('uses cookie and CSRF transport for web without exposing refresh tokens in JSON', async () => {
    const loginResponse = await api()
      .post('/api/v1/auth/login')
      .set('X-Auth-Transport', 'web')
      .send({ company_code: 'auth-a-test', email: SHARED_EMAIL, password: PASSWORD })
      .expect(200);
    expect(loginResponse.body.refresh_token).toBeUndefined();

    const refreshCookie = cookieValue(loginResponse.headers['set-cookie'], 'refresh_token');
    const csrf = cookieValue(loginResponse.headers['set-cookie'], 'csrf_token');
    expect(refreshCookie).toBeTruthy();
    expect(csrf).toBeTruthy();
    const cookie = `refresh_token=${refreshCookie}; csrf_token=${csrf}`;

    await api()
      .post('/api/v1/auth/refresh')
      .set('X-Auth-Transport', 'web')
      .set('Cookie', cookie)
      .set('Origin', 'http://127.0.0.1')
      .expect(403);

    const refreshed = await api()
      .post('/api/v1/auth/refresh')
      .set('X-Auth-Transport', 'web')
      .set('Cookie', cookie)
      .set('Origin', 'http://127.0.0.1')
      .set('X-CSRF-Token', csrf!)
      .expect(200);
    expect(refreshed.body.refresh_token).toBeUndefined();
    const issuedCookie = cookieValue(refreshed.headers['set-cookie'], 'refresh_token');
    expect(issuedCookie).toBeTruthy();
    expect(issuedCookie === refreshCookie).toBe(false);
    const recovered = await api()
      .post('/api/v1/auth/refresh')
      .set('X-Auth-Transport', 'web')
      .set('Cookie', cookie)
      .set('Origin', 'http://127.0.0.1')
      .set('X-CSRF-Token', csrf!)
      .expect(200);
    expect(recovered.body.refresh_token).toBeUndefined();
    expect(cookieValue(recovered.headers['set-cookie'], 'refresh_token') === issuedCookie).toBe(true);
    expect(recovered.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringMatching(/^refresh_token=.*; HttpOnly(?:;|$)/i),
    ]));

    await api()
      .post('/api/v1/auth/refresh')
      .set('X-Auth-Transport', 'web')
      .set('Cookie', cookie)
      .set('Origin', 'http://127.0.0.1')
      .set('X-CSRF-Token', csrf!)
      .send({ refresh_token: 'conflict' })
      .expect(400);
  });

  it('returns HTTP 409 AUTH_ATTEMPT_IN_PROGRESS for an active attempt', async () => {
    const identityKeys = app.get(IdentityKeyService);
    const identity = JSON.stringify(['auth-a-test', SHARED_EMAIL]);
    const active = identityKeys.active(identity);
    const attemptId = randomUUID();

    await prisma.authAttempt.upsert({
      where: { identityHash: active.hash },
      create: {
        tenantId: TENANT_A,
        identityHash: active.hash,
        identityKeyVersion: active.version,
        activeAttemptId: attemptId,
        activeAttemptExpiresAt: new Date(Date.now() + 30_000),
      },
      update: {
        activeAttemptId: attemptId,
        activeAttemptExpiresAt: new Date(Date.now() + 30_000),
      },
    });

    const response = await login({
      company_code: 'auth-a-test',
      email: SHARED_EMAIL,
      password: PASSWORD,
    }).expect(409);
    expect(response.body.code).toBe('AUTH_ATTEMPT_IN_PROGRESS');

    await prisma.authAttempt.deleteMany({ where: { identityHash: active.hash } });
  });

  it('aggregates IPv6 by /64 and enforces the durable IP failed-attempt cap', async () => {
    const throttle = app.get(IpThrottleService);
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;

    expect(throttle.bucket('2001:db8:abcd:1234:5678::1')).toBe(
      throttle.bucket('2001:db8:abcd:1234:9999::2'),
    );
    expect(throttle.bucket('2001:db8:abcd:1234::1')).not.toBe(
      throttle.bucket('2001:db8:abcd:9999::1'),
    );

    app.getHttpAdapter().getInstance().set('trust proxy', true);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await throttle.recordFailure(ip);
    }
    const limited = await api()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ company_code: 'auth-a-test', email: SHARED_EMAIL, password: PASSWORD })
      .expect(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });

  it('returns 409 AUTH_ATTEMPT_IN_PROGRESS for a duplicate active attempt', async () => {
    const identity = JSON.stringify(['auth-a-test', 'duplicate@example.test']);
    const first = await attempts.begin(identity, null);
    const duplicate = await attempts.begin(identity, null).then(
      () => null,
      (error: { getStatus?: () => number }) => error,
    );
    expect(duplicate?.getStatus?.()).toBe(409);
    await attempts.recordFailure(first);
  });
});
