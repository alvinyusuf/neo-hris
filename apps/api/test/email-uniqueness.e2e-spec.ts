import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const prisma = new PrismaClient();

const TENANT_A = '91919191-9191-9191-9191-919191919191';
const TENANT_B = '92929292-9292-9292-9292-929292929292';

describe('D-041 functional email uniqueness (integration)', () => {
  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Email A', companyCode: 'email-a-test' },
        { id: TENANT_B, name: 'Email B', companyCode: 'email-b-test' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await prisma.$disconnect();
  });

  it('rejects case-insensitive duplicates within one tenant', async () => {
    await prisma.user.create({
      data: { tenantId: TENANT_A, email: 'Case@Test.Example', passwordHash: 'h' },
    });
    await expect(
      prisma.user.create({
        data: { tenantId: TENANT_A, email: 'case@test.example', passwordHash: 'h' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('allows the same email in a different tenant', async () => {
    const user = await prisma.user.create({
      data: { tenantId: TENANT_B, email: 'case@test.example', passwordHash: 'h' },
    });
    expect(user.tenantId).toBe(TENANT_B);
  });
});
