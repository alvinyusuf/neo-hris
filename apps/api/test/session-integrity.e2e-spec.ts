import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL ?? '';

// Safety guard: this suite creates and deletes session data. It must never run
// against the development database.
if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const prisma = new PrismaClient();

const TENANT = '21212121-2121-2121-2121-212121212121';
const FAMILY = '31313131-3131-3131-3131-313131313131';
let userId = '';

describe('SYS-001 session integrity (integration)', () => {
  beforeAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: TENANT } });
    await prisma.user.deleteMany({ where: { tenantId: TENANT } });
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
    await prisma.tenant.create({
      data: { id: TENANT, name: 'Session Tenant', companyCode: 'sess-test' },
    });
    const user = await prisma.user.create({
      data: { tenantId: TENANT, email: 'session@example.test', passwordHash: 'hash' },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: TENANT } });
    await prisma.user.deleteMany({ where: { tenantId: TENANT } });
    await prisma.auditLog.deleteMany({ where: { tenantId: TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TENANT } });
    await prisma.$disconnect();
  });

  it('enforces the absolute-expiry anchor at the database level', async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO sessions (id, tenant_id, user_id, refresh_token_hash, family_id, expires_at, created_at)
         VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'missing-abs', $3::uuid, now(), now())`,
        TENANT,
        userId,
        FAMILY,
      ),
    ).rejects.toThrow();
  });

  it('rejects a duplicate refresh-token hash', async () => {
    const expiresAt = new Date(Date.now() + 7 * 86_400_000);
    const absoluteExpiresAt = new Date(Date.now() + 30 * 86_400_000);
    const data = {
      tenantId: TENANT,
      userId,
      refreshTokenHash: 'duplicate-hash',
      familyId: FAMILY,
      expiresAt,
      absoluteExpiresAt,
    };

    await prisma.session.create({ data });
    await expect(prisma.session.create({ data })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('persists the absolute anchor and allows rotated_at to be null then set', async () => {
    const expiresAt = new Date(Date.now() + 7 * 86_400_000);
    const absoluteExpiresAt = new Date(Date.now() + 30 * 86_400_000);
    const session = await prisma.session.create({
      data: {
        tenantId: TENANT,
        userId,
        refreshTokenHash: 'anchor-hash',
        familyId: FAMILY,
        expiresAt,
        absoluteExpiresAt,
      },
    });

    expect(session.rotatedAt).toBeNull();
    expect(session.absoluteExpiresAt.toISOString()).toBe(absoluteExpiresAt.toISOString());

    const rotatedAt = new Date();
    const rotated = await prisma.session.update({
      where: { id: session.id },
      data: { rotatedAt },
    });
    expect(rotated.rotatedAt?.toISOString()).toBe(rotatedAt.toISOString());
  });
});
