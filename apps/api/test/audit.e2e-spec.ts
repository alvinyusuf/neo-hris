process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { AuditService } from '../src/modules/sys/audit/audit.service';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const TENANT_A = 'c3c3c3c3-c3c3-c3c3-c3c3-c3c3c3c3c3c3';
const TENANT_B = 'd4d4d4d4-d4d4-d4d4-d4d4-d4d4d4d4d4d4';

describe('SYS-004 audit service (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let audit: AuditService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    audit = app.get(AuditService);

    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Audit A', companyCode: 'audit-a-test' },
        { id: TENANT_B, name: 'Audit B', companyCode: 'audit-b-test' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await app.close();
  });

  it('records an attributed audit event with redacted metadata', async () => {
    await audit.record(prisma, {
      tenantId: TENANT_A,
      actorUserId: null,
      actorType: 'SYSTEM',
      action: 'test.action',
      entityType: 'employee',
      entityId: '11111111-1111-1111-1111-111111111111',
      metadata: {
        password: 'secret',
        refresh_token: 'token',
        email: 'person@example.test',
        fields: ['full_name'],
        note: 'kept',
      },
    });

    const row = await prisma.auditLog.findFirst({
      where: { tenantId: TENANT_A, action: 'test.action' },
      orderBy: { createdAt: 'desc' },
    });
    expect(row?.actorType).toBe('SYSTEM');
    expect(row?.metadata).toMatchObject({
      password: '[REDACTED]',
      refresh_token: '[REDACTED]',
      email: '[REDACTED]',
      note: 'kept',
    });
  });

  it('keeps audit rows tenant-scoped', async () => {
    await audit.record(prisma, {
      tenantId: TENANT_B,
      action: 'test.tenant_b',
      entityType: 'tenant',
    });
    const rowsA = await prisma.auditLog.findMany({ where: { tenantId: TENANT_A } });
    const rowsB = await prisma.auditLog.findMany({ where: { tenantId: TENANT_B } });
    expect(rowsA.every((row) => row.tenantId === TENANT_A)).toBe(true);
    expect(rowsB.some((row) => row.action === 'test.tenant_b')).toBe(true);
    expect(rowsA.some((row) => row.action === 'test.tenant_b')).toBe(false);
  });

  it('rolls the audit row back with the business transaction', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await audit.record(tx, {
          tenantId: TENANT_A,
          action: 'test.rollback',
          entityType: 'employee',
        });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await prisma.auditLog.count({ where: { action: 'test.rollback' } })).toBe(0);
  });

  it('purges rows older than the retention window', async () => {
    await prisma.auditLog.create({
      data: {
        tenantId: TENANT_A,
        actorType: 'SYSTEM',
        action: 'test.expired',
        entityType: 'tenant',
        createdAt: new Date(Date.now() - 3 * 86_400_000),
      },
    });
    const removed = await audit.purge(1);
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await prisma.auditLog.count({ where: { action: 'test.expired' } })).toBe(0);
  });
});
