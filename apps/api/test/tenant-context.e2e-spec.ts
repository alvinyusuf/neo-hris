process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const TENANT_A = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1';
const TENANT_B = 'b2b2b2b2-b2b2-b2b2-b2b2-b2b2b2b2b2b2';

async function statusOf(promise: Promise<unknown>): Promise<number | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return (error as { getStatus?: () => number }).getStatus?.();
  }
}

describe('SYS-002 tenant context (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;
  let employeeA: string;
  let employeeB: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    tenantContext = app.get(TenantContext);

    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });

    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Context A', companyCode: 'context-a-test' },
        { id: TENANT_B, name: 'Context B', companyCode: 'context-b-test' },
      ],
    });

    const joinDate = new Date('2026-01-01');
    const a = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: { tenantId: TENANT_A, employeeNo: 'CTX-A', fullName: 'Context A', joinDate },
      }),
    );
    const b = await tenantContext.runAsync({ tenantId: TENANT_B }, () =>
      prisma.employee.create({
        data: { tenantId: TENANT_B, employeeNo: 'CTX-B', fullName: 'Context B', joinDate },
      }),
    );
    employeeA = a.id;
    employeeB = b.id;
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await tenantContext.runAsync({ tenantId }, () => prisma.employee.deleteMany());
    }
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await app.close();
  });

  it('fails closed without tenant context for enforced models', async () => {
    expect(await statusOf(prisma.employee.findMany())).toBe(403);
  });

  it('injects the tenant predicate on reads', async () => {
    const rows = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.findMany(),
    );
    expect(rows.map((row) => row.id)).toEqual([employeeA]);
    expect(rows.every((row) => row.tenantId === TENANT_A)).toBe(true);

    const crossTenant = await tenantContext.runAsync({ tenantId: TENANT_B }, () =>
      prisma.employee.findFirst({ where: { id: employeeA } }),
    );
    expect(crossTenant).toBeNull();
  });

  it('injects tenant on writes and rejects cross-tenant data', async () => {
    const created = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: {
          employeeNo: 'CTX-A2',
          fullName: 'Context A2',
          joinDate: new Date('2026-01-01'),
        } as never,
      }),
    );
    expect(created.tenantId).toBe(TENANT_A);

    expect(
      await statusOf(
        tenantContext.runAsync({ tenantId: TENANT_A }, () =>
          prisma.employee.create({
            data: {
              tenantId: TENANT_B,
              employeeNo: 'CTX-X',
              fullName: 'Cross',
              joinDate: new Date('2026-01-01'),
            },
          }),
        ),
      ),
    ).toBe(403);
  });

  it('requires tenantId for findUnique on enforced models', async () => {
    expect(
      await statusOf(
        tenantContext.runAsync({ tenantId: TENANT_A }, () =>
          prisma.employee.findUnique({ where: { id: employeeA } }),
        ),
      ),
    ).toBe(403);

    const composite = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.findUnique({
        where: { tenantId_id: { tenantId: TENANT_A, id: employeeA } },
      }),
    );
    expect(composite?.id).toBe(employeeA);
  });

  it('keeps concurrent request contexts separate', async () => {
    const [rowsA, rowsB] = await Promise.all([
      tenantContext.runAsync({ tenantId: TENANT_A }, async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return prisma.employee.findMany();
      }),
      tenantContext.runAsync({ tenantId: TENANT_B }, async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return prisma.employee.findMany();
      }),
    ]);
    expect(rowsA.every((row) => row.tenantId === TENANT_A)).toBe(true);
    expect(rowsB.every((row) => row.tenantId === TENANT_B)).toBe(true);
  });

  it('applies the tenant predicate inside interactive transactions', async () => {
    const rows = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.$transaction((tx) => tx.employee.findMany()),
    );
    expect(rows.every((row) => row.tenantId === TENANT_A)).toBe(true);
    expect(rows.some((row) => row.id === employeeB)).toBe(false);
  });

  it('does not claim isolation for raw SQL', async () => {
    const rows = await prisma.$queryRawUnsafe<{ tenant_id: string }[]>(
      `SELECT tenant_id FROM employees WHERE id IN ($1::uuid, $2::uuid)`,
      employeeA,
      employeeB,
    );
    // Documents the boundary: raw SQL bypasses the extension.
    expect(new Set(rows.map((row) => row.tenant_id))).toEqual(
      new Set([TENANT_A, TENANT_B]),
    );
  });
});
