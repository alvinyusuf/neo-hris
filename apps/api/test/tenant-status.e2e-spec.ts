import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL ?? '';

// Safety guard: this suite creates and deletes tenant data. It must never run
// against the development database.
if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const prisma = new PrismaClient();

const TENANT = '41414141-4141-4141-4141-414141414141';

describe('SYS-001 tenant status (integration)', () => {
  beforeAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: TENANT } });
    await prisma.user.deleteMany({ where: { tenantId: TENANT } });
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: TENANT } });
    await prisma.user.deleteMany({ where: { tenantId: TENANT } });
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
    await prisma.$disconnect();
  });

  it('defaults to ACTIVE when status is omitted', async () => {
    const tenant = await prisma.tenant.create({
      data: { id: TENANT, name: 'Tenant Status', companyCode: 'tenant-status-test' },
    });
    expect(tenant.status).toBe('ACTIVE');
  });

  it('persists SUSPENDED', async () => {
    const tenant = await prisma.tenant.update({
      where: { id: TENANT },
      data: { status: 'SUSPENDED' },
    });
    expect(tenant.status).toBe('SUSPENDED');
  });

  it('exposes exactly the approved enum values and rejects others at the database level', async () => {
    const values = await prisma.$queryRawUnsafe<{ enumlabel: string }[]>(
      `SELECT e.enumlabel
         FROM pg_enum e
         JOIN pg_type t ON t.oid = e.enumtypid
         JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'tenant_status'
          AND n.nspname = current_schema()
        ORDER BY e.enumsortorder`,
    );
    expect(values.map((row) => row.enumlabel)).toEqual(['ACTIVE', 'SUSPENDED']);

    await expect(
      prisma.$executeRawUnsafe(`UPDATE tenants SET status = 'DELETED' WHERE id = $1::uuid`, TENANT),
    ).rejects.toThrow();
  });
});
