import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import { createHash, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import type { AuthPrincipal } from '../src/modules/sys/auth/auth.guard';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { PrismaService } from '../src/prisma/prisma.service';
import { assertSafeSeedTarget } from '../src/scripts/seed-guard';

const { databaseName } = assertSafeSeedTarget({
  databaseUrl: process.env.DATABASE_URL,
  allowSeed: 'true',
  nodeEnv: process.env.NODE_ENV,
});
if (databaseName !== 'neo_hris_test') {
  throw new Error('Session authorization tests require the designated QA database neo_hris_test.');
}

const password = 'QaSessionFixturePassword!8';
const changedPassword = 'QaChangedFixturePassword!9';
const email = 'session-owner@example.test';
const tenantId = randomUUID();
const otherTenantId = randomUUID();
const userId = randomUUID();
const otherUserId = randomUUID();
const companyCode = `session-${tenantId.slice(0, 8)}`;

interface SessionTokens {
  access_token: string;
  refresh_token: string;
}

describe('authenticated request session authorization', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let passwordHash: string;

  const api = () => request(app.getHttpServer());
  const login = async (): Promise<SessionTokens> => {
    const response = await api().post('/api/v1/auth/login')
      .set('X-Auth-Transport', 'api')
      .send({ company_code: companyCode, email, password })
      .expect(200);
    return response.body as SessionTokens;
  };
  const me = (access: string) =>
    api().get('/api/v1/auth/me').set('Authorization', `Bearer ${access}`);
  const refresh = (token: string) =>
    api().post('/api/v1/auth/refresh').set('X-Auth-Transport', 'api')
      .send({ refresh_token: token });
  const changePassword = (access: string) =>
    api().post('/api/v1/auth/change-password').set('Authorization', `Bearer ${access}`)
      .send({ current_password: password, new_password: changedPassword });
  const tokenClaims = async (access: string): Promise<AuthPrincipal> => {
    const { sub, tid, sid, role } = await jwt.verifyAsync<AuthPrincipal>(access);
    return { sub, tid, sid, role };
  };
  const expectRevoked = async (access: string) => {
    const response = await me(access).expect(401);
    expect(response.body.code).toBe('AUTH_SESSION_REVOKED');
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
    passwordHash = await hash(password, ARGON2_OPTIONS);
    await prisma.tenant.createMany({ data: [
      { id: tenantId, companyCode, name: 'Session QA' },
      { id: otherTenantId, companyCode: `other-${companyCode}`, name: 'Other Session QA' },
    ] });
    await prisma.user.createMany({ data: [
      { id: userId, tenantId, email, passwordHash, role: 'COMPANY_ADMIN' },
      { id: otherUserId, tenantId, email: 'different-owner@example.test', passwordHash },
    ] });
  });

  beforeEach(async () => {
    await prisma.tenant.update({ where: { id: tenantId }, data: { status: 'ACTIVE' } });
    await prisma.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE', role: 'COMPANY_ADMIN', passwordHash, mustChangePassword: false },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects the still-unexpired access token immediately after logout', async () => {
    const { access_token } = await login();
    await me(access_token).expect(200);
    await api().post('/api/v1/auth/logout')
      .set('X-Auth-Transport', 'api')
      .set('Authorization', `Bearer ${access_token}`)
      .expect(204);
    await expectRevoked(access_token);
  });

  it('keeps the current access family and rejects the other family after D-034 password change', async () => {
    const current = await login();
    const other = await login();
    await changePassword(current.access_token).expect(204);
    await me(current.access_token).expect(200);
    await expectRevoked(other.access_token);
  });

  it('preserves access through normal rotation and rejects both access tokens after later reuse', async () => {
    const first = await login();
    const rotated = (await refresh(first.refresh_token).expect(200)).body as SessionTokens;
    await me(first.access_token).expect(200);
    await me(rotated.access_token).expect(200);
    await prisma.session.update({
      where: { refreshTokenHash: createHash('sha256').update(first.refresh_token).digest('hex') },
      data: { rotatedAt: new Date(0) },
    });
    expect((await refresh(first.refresh_token).expect(401)).body.code).toBe('AUTH_TOKEN_REUSED');
    await expectRevoked(first.access_token);
    await expectRevoked(rotated.access_token);
  });

  it('rejects a signed access token with no session family', async () => {
    const token = await jwt.signAsync({ sub: userId, tid: tenantId, sid: randomUUID(), role: 'COMPANY_ADMIN' });
    await expectRevoked(token);
  });

  it.each(['expiresAt', 'absoluteExpiresAt'] as const)('rejects a family with elapsed %s', async (field) => {
    const { access_token } = await login();
    const { sid } = await tokenClaims(access_token);
    await prisma.session.updateMany({ where: { familyId: sid }, data: { [field]: new Date(0) } });
    await expectRevoked(access_token);
  });

  it.each([
    ['owner', { sub: otherUserId }],
    ['tenant', { tid: otherTenantId }],
  ] as const)('rejects and revokes a valid family with mismatched signed %s', async (_label, mismatch) => {
    const { access_token } = await login();
    const claims = await tokenClaims(access_token);
    await expectRevoked(await jwt.signAsync({ ...claims, ...mismatch }));
    const row = await prisma.session.findFirstOrThrow({ where: { familyId: claims.sid } });
    expect(row.revokedAt).not.toBeNull();
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { tenantId, action: 'auth.session.revoked', entityId: claims.sid },
    });
    expect(audit).toMatchObject({
      actorType: 'SYSTEM',
      metadata: { userId, reason: 'principal_mismatch' },
    });
    await expectRevoked(access_token);
  });

  it('rejects access after disabling the persisted user', async () => {
    const { access_token } = await login();
    await prisma.user.update({ where: { id: userId }, data: { status: 'INACTIVE' } });
    expect((await me(access_token).expect(403)).body.code).toBe('AUTH_ACCOUNT_DISABLED');
  });

  it('rejects access after suspending the persisted tenant', async () => {
    const { access_token } = await login();
    await prisma.tenant.update({ where: { id: tenantId }, data: { status: 'SUSPENDED' } });
    expect((await me(access_token).expect(403)).body.code).toBe('AUTH_ACCOUNT_DISABLED');
  });

  it('resolves the current role from storage instead of granting a stale administrator claim', async () => {
    const { access_token } = await login();
    const settings = () => api().get('/api/v1/company-settings')
      .set('Authorization', `Bearer ${access_token}`);
    await settings().expect(200);
    await prisma.user.update({ where: { id: userId }, data: { role: 'EMPLOYEE' } });
    expect((await settings().expect(403)).body.code).toBe('AUTH_FORBIDDEN');
    expect((await me(access_token).expect(200)).body.role).toBe('EMPLOYEE');
  });

  it('honors a newly required password change and keeps the current family after completion', async () => {
    const { access_token } = await login();
    await prisma.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
    expect((await me(access_token).expect(403)).body.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');
    await changePassword(access_token).expect(204);
    await me(access_token).expect(200);
  });
});
