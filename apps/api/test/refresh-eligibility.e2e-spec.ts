import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import type { Prisma } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthRepository } from '../src/modules/sys/auth/auth.repository';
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
const email = 'session-owner@example.test';
const tenantId = randomUUID();
const userId = randomUUID();
const companyCode = `refresh-${tenantId.slice(0, 8)}`;

interface SessionTokens {
  access_token: string;
  refresh_token: string;
}

describe('refresh issuance eligibility', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let repository: AuthRepository;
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
  const refresh = (token: string, instance = app) =>
    request(instance.getHttpServer()).post('/api/v1/auth/refresh').set('X-Auth-Transport', 'api')
      .send({ refresh_token: token });
  const tokenClaims = async (access: string): Promise<AuthPrincipal> => {
    const { sub, tid, sid, role } = await jwt.verifyAsync<AuthPrincipal>(access);
    return { sub, tid, sid, role };
  };
  const expectRevoked = async (access: string) => {
    const response = await me(access).expect(401);
    expect(response.body.code).toBe('AUTH_SESSION_REVOKED');
  };

  async function createApp(): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const instance = moduleRef.createNestApplication();
    instance.setGlobalPrefix('api/v1');
    instance.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await instance.init();
    return instance;
  }

  async function openReader(versions: readonly number[], activeVersion: number) {
    const previousKeys = process.env.AUTH_REFRESH_SUCCESSOR_KEYS;
    const previousVersion = process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION;
    try {
      process.env.AUTH_REFRESH_SUCCESSOR_KEYS = JSON.stringify(
        versions.map((version) => [version, fixtureKeys.get(version)]),
      );
      process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION = String(activeVersion);
      return await createApp();
    } finally {
      if (previousKeys === undefined) delete process.env.AUTH_REFRESH_SUCCESSOR_KEYS;
      else process.env.AUTH_REFRESH_SUCCESSOR_KEYS = previousKeys;
      if (previousVersion === undefined) delete process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION;
      else process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION = previousVersion;
    }
  }

  const fixtureKeys = new Map([1, 2].map((version) =>
    [version, randomBytes(32).toString('base64')] as const));

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
    repository = app.get(AuthRepository);
    passwordHash = await hash(password, ARGON2_OPTIONS);
    await prisma.tenant.create({ data: { id: tenantId, companyCode, name: 'Refresh QA' } });
    await prisma.user.create({
      data: { id: userId, tenantId, email, passwordHash, role: 'COMPANY_ADMIN' },
    });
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


  const rowFor = (token: string) => prisma.session.findUniqueOrThrow({
    where: { refreshTokenHash: createHash('sha256').update(token).digest('hex') },
  });
  const snapshot = (familyId: string) => prisma.session.findMany({
    where: { familyId },
    orderBy: { id: 'asc' },
  });

  async function rejectsRefresh(token: string) {
    expect((await refresh(token).expect(401)).body.code).toBe('AUTH_SESSION_REVOKED');
  }

  async function expectNoNewRotation(initial: SessionTokens, expectedRows: number) {
    const { sid } = await tokenClaims(initial.access_token);
    expect(await prisma.session.count({ where: { familyId: sid } })).toBe(expectedRows);
  }

  async function rotate(initial: SessionTokens): Promise<SessionTokens> {
    const response = await refresh(initial.refresh_token).expect(200);
    expect(response.body.refresh_token).toEqual(expect.any(String));
    return response.body as SessionTokens;
  }

  function gateAfterLookup() {
    let enter!: () => void;
    let resume!: () => void;
    const entered = new Promise<void>((resolve) => { enter = resolve; });
    const released = new Promise<void>((resolve) => { resume = resolve; });
    const lookup = repository.findSessionByRefreshHash.bind(repository);
    jest.spyOn(repository, 'findSessionByRefreshHash').mockImplementationOnce(async (hashValue) => {
      const row = await lookup(hashValue);
      enter();
      await released;
      return row;
    });
    return { entered, resume };
  }

  afterEach(() => jest.restoreAllMocks());

  it('recovers the exact immediate successor without changing persisted session state', async () => {
    const first = await login();
    const { sid } = await tokenClaims(first.access_token);
    const root = await rowFor(first.refresh_token);
    expect(root.refreshDerivationKeyVersion).toBeNull();
    const successor = await rotate(first);
    const successorRow = await rowFor(successor.refresh_token);
    expect(successorRow.refreshDerivationKeyVersion).toBeGreaterThan(0);
    expect(successorRow.absoluteExpiresAt).toEqual(root.absoluteExpiresAt);

    const beforeRetry = await snapshot(sid);
    const retry = await rotate(first);
    expect(retry.refresh_token === successor.refresh_token).toBe(true);
    expect((await tokenClaims(retry.access_token)).sid).toBe(sid);
    expect(await snapshot(sid)).toEqual(beforeRetry);

    const tip = await rotate(successor);
    const afterNextRotation = await snapshot(sid);
    expect(afterNextRotation).toHaveLength(3);
    expect((await rotate(first)).refresh_token === successor.refresh_token).toBe(true);
    expect((await rotate(successor)).refresh_token === tip.refresh_token).toBe(true);
    expect(await snapshot(sid)).toEqual(afterNextRotation);
  });

  it('recovers across independent readers and restart with staged key version changes', async () => {
    const first = await login();
    const { sid } = await tokenClaims(first.access_token);
    const writer = await openReader([1, 2], 1);
    const reader = await openReader([1, 2], 2);
    let successor: SessionTokens;
    try {
      const issued = await refresh(first.refresh_token, writer).expect(200);
      successor = issued.body as SessionTokens;
      expect((await rowFor(successor.refresh_token)).refreshDerivationKeyVersion).toBe(1);
      const recovered = await refresh(first.refresh_token, reader).expect(200);
      expect(recovered.body.refresh_token === successor.refresh_token).toBe(true);
      expect(await snapshot(sid)).toHaveLength(2);
    } finally {
      await Promise.all([writer.close(), reader.close()]);
    }
    const beforeRestart = await snapshot(sid);
    const restarted = await openReader([1, 2], 2);
    try {
      const result = await refresh(first.refresh_token, restarted).expect(200);
      expect(result.body.refresh_token === successor.refresh_token).toBe(true);
      expect(await snapshot(sid)).toEqual(beforeRestart);
      const current = await refresh(successor.refresh_token, restarted).expect(200);
      expect((await rowFor(current.body.refresh_token)).refreshDerivationKeyVersion).toBe(2);
      const retry = await refresh(successor.refresh_token, restarted).expect(200);
      expect(retry.body.refresh_token === current.body.refresh_token).toBe(true);
    } finally {
      await restarted.close();
    }
  });

  it('returns a temporary service error for missing key material without changing the family', async () => {
    const first = await login();
    const { sid } = await tokenClaims(first.access_token);
    const writer = await openReader([1], 1);
    const reader = await openReader([2], 2);
    try {
      const successor = await refresh(first.refresh_token, writer).expect(200);
      const before = await snapshot(sid);
      const error = await refresh(first.refresh_token, reader).expect(503);
      expect(error.body.code).toBe('AUTH_REFRESH_UNAVAILABLE');
      expect(error.body.access_token).toBeUndefined();
      expect(error.body.refresh_token).toBeUndefined();
      expect(error.headers['set-cookie']).toBeUndefined();
      const csrf = randomBytes(32).toString('base64url');
      const webError = await request(reader.getHttpServer()).post('/api/v1/auth/refresh')
        .set('X-Auth-Transport', 'web')
        .set('Origin', 'http://127.0.0.1')
        .set('X-CSRF-Token', csrf)
        .set('Cookie', `refresh_token=${first.refresh_token}; csrf_token=${csrf}`)
        .expect(503);
      expect(webError.body.code).toBe('AUTH_REFRESH_UNAVAILABLE');
      expect(webError.headers['set-cookie']).toBeUndefined();
      expect(await snapshot(sid)).toEqual(before);
      await me(successor.body.access_token).expect(200);
      const recovered = await refresh(first.refresh_token, writer).expect(200);
      expect(recovered.body.refresh_token === successor.body.refresh_token).toBe(true);
    } finally {
      await Promise.all([writer.close(), reader.close()]);
    }
  });

  it.each(['legacy successor', 'corrupted hash', 'future rotation'] as const)('fails closed for a %s within grace', async (state) => {
    const first = await login();
    const unrelated = await login();
    const { sid } = await tokenClaims(first.access_token);
    const successor = await rotate(first);
    const row = await rowFor(successor.refresh_token);
    if (state === 'future rotation') {
      await prisma.session.update({
        where: { id: (await rowFor(first.refresh_token)).id },
        data: { rotatedAt: new Date(Date.now() + 60_000) },
      });
    } else {
      await prisma.session.update({
        where: { id: row.id },
        data: state === 'legacy successor'
          ? { refreshDerivationKeyVersion: null }
          : { refreshTokenHash: randomBytes(32).toString('hex') },
      });
    }
    await rejectsRefresh(first.refresh_token);
    const family = await snapshot(sid);
    expect(family).toHaveLength(2);
    expect(family.every((session) => session.revokedAt !== null)).toBe(true);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { tenantId, entityId: sid, entityType: 'session_family', action: 'auth.session.revoked' },
    });
    expect(audit.metadata).toEqual({
      reason: state === 'legacy successor' ? 'legacy_successor' : 'refresh_integrity_mismatch',
    });
    await expectRevoked(successor.access_token);
    await me(unrelated.access_token).expect(200);
  });

  it('rejects a rotated successor whose chain no longer reaches the same-family tip', async () => {
    const first = await login();
    const unrelated = await login();
    const { sid } = await tokenClaims(first.access_token);
    const successor = await rotate(first);
    await rotate(successor);
    await prisma.session.update({
      where: { id: (await rowFor(successor.refresh_token)).id },
      data: { replacedBySessionId: (await rowFor(unrelated.refresh_token)).id },
    });
    await rejectsRefresh(first.refresh_token);
    const family = await snapshot(sid);
    expect(family).toHaveLength(3);
    expect(family.every((session) => session.revokedAt !== null)).toBe(true);
    await me(unrelated.access_token).expect(200);
  });

  it.each(['unrotated', 'rotated'] as const)('rejects an expired sliding lifetime on a %s token', async (state) => {
    const first = await login();
    if (state === 'rotated') await rotate(first);
    const row = await rowFor(first.refresh_token);
    await prisma.session.update({ where: { id: row.id }, data: { expiresAt: new Date(0) } });
    await rejectsRefresh(first.refresh_token);
    await expectNoNewRotation(first, state === 'rotated' ? 2 : 1);
  });

  it.each(['expiresAt', 'revokedAt'] as const)('rejects grace when the immediate successor has elapsed %s', async (field) => {
    const first = await login();
    const successor = await rotate(first);
    const row = await rowFor(successor.refresh_token);
    await prisma.session.update({ where: { id: row.id }, data: { [field]: new Date(0) } });
    await rejectsRefresh(first.refresh_token);
    await expectNoNewRotation(first, 2);
  });

  it.each(['user', 'tenant'] as const)('checks the current %s status before issuing inside grace', async (account) => {
    const first = await login();
    await rotate(first);
    if (account === 'user') {
      await prisma.user.update({ where: { id: userId }, data: { status: 'INACTIVE' } });
    } else {
      await prisma.tenant.update({ where: { id: tenantId }, data: { status: 'SUSPENDED' } });
    }
    await rejectsRefresh(first.refresh_token);
    await expectNoNewRotation(first, 2);
  });

  it.each(['unrotated', 'rotated'] as const)('rejects an elapsed absolute family expiry with a %s token', async (state) => {
    const first = await login();
    if (state === 'rotated') await rotate(first);
    const { sid } = await tokenClaims(first.access_token);
    await prisma.session.updateMany({ where: { familyId: sid }, data: { absoluteExpiresAt: new Date(0) } });
    await rejectsRefresh(first.refresh_token);
    await expectNoNewRotation(first, state === 'rotated' ? 2 : 1);
  });

  it.each(['user', 'tenant'] as const)('rejects ordinary rotation after a concurrent %s change commits', async (account) => {
    const first = await login();
    const gate = gateAfterLookup();
    const pending = refresh(first.refresh_token).then((response) => response);
    await gate.entered;
    try {
      if (account === 'user') {
        await prisma.user.update({ where: { id: userId }, data: { status: 'INACTIVE' } });
      } else {
        await prisma.tenant.update({ where: { id: tenantId }, data: { status: 'SUSPENDED' } });
      }
    } finally {
      gate.resume();
    }
    const response = await pending;
    expect({ status: response.status, code: response.body.code }).toEqual({ status: 401, code: 'AUTH_SESSION_REVOKED' });
    await expectNoNewRotation(first, 1);
  });

  it('cannot issue a successor when concurrent logout revokes the family after lookup', async () => {
    const first = await login();
    const gate = gateAfterLookup();
    const pending = refresh(first.refresh_token).then((response) => response);
    await gate.entered;
    try {
      await api().post('/api/v1/auth/logout')
        .set('X-Auth-Transport', 'api')
        .set('Authorization', `Bearer ${first.access_token}`)
        .expect(204);
    } finally {
      gate.resume();
    }
    const response = await pending;
    expect({ status: response.status, code: response.body.code }).toEqual({ status: 401, code: 'AUTH_SESSION_REVOKED' });
    await expectNoNewRotation(first, 1);
    await expectRevoked(first.access_token);
  });

  it('revokes the committed successor when logout overlaps a winning refresh transaction', async () => {
    const first = await login();
    const rotateSession = repository.rotateRefreshSession.bind(repository);
    const transact = prisma.$transaction.bind(prisma);
    let beforeCommit!: () => void;
    let continueCommit!: () => void;
    const waitingToCommit = new Promise<void>((resolve) => { beforeCommit = resolve; });
    const releaseCommit = new Promise<void>((resolve) => { continueCommit = resolve; });
    jest.spyOn(repository, 'rotateRefreshSession').mockImplementationOnce((lookup, nextHash, issue) => {
      jest.spyOn(prisma, '$transaction').mockImplementationOnce((async (
        work: (tx: Prisma.TransactionClient) => Promise<unknown>,
      ) => transact(async (tx) => {
        const result = await work(tx);
        beforeCommit();
        await releaseCommit;
        return result;
      })) as typeof prisma.$transaction);
      return rotateSession(lookup, nextHash, issue);
    });
    let reachedLogout!: () => void;
    const logoutReachedRepository = new Promise<void>((resolve) => { reachedLogout = resolve; });
    const revoke = repository.revokeFamily.bind(repository);
    jest.spyOn(repository, 'revokeFamily').mockImplementationOnce((family, sessionId) => {
      reachedLogout();
      return revoke(family, sessionId);
    });

    const refreshing = rotate(first);
    await waitingToCommit;
    const logout = api().post('/api/v1/auth/logout')
      .set('X-Auth-Transport', 'api')
      .set('Authorization', `Bearer ${first.access_token}`)
      .then((response) => response);
    try {
      await logoutReachedRepository;
    } finally {
      continueCommit();
    }
    const [issued, revoked] = await Promise.all([refreshing, logout]);
    expect(revoked.status).toBe(204);
    await expectNoNewRotation(first, 2);
    await rejectsRefresh(issued.refresh_token);
    await expectRevoked(issued.access_token);
  });
});
