import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import type { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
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
  const refresh = (token: string) =>
    api().post('/api/v1/auth/refresh').set('X-Auth-Transport', 'api')
      .send({ refresh_token: token });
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
    jest.spyOn(repository, 'revokeFamily').mockImplementationOnce((family) => {
      reachedLogout();
      return revoke(family);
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
