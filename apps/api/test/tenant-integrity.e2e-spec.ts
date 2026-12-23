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

const TENANT_A = '11111111-1111-1111-1111-111111111111';
const TENANT_B = '12121212-1212-1212-1212-121212121212';
const BOGUS_TENANT = '99999999-0000-0000-0000-000000000000';

const ids: {
  user?: string;
  session?: string;
  audit?: string;
  department?: string;
  position?: string;
  workLocation?: string;
  employeeA?: string;
  employeeB?: string;
  emergency?: string;
} = {};

async function expectForeignKeyRejection(promise: Promise<unknown>): Promise<void> {
  try {
    await promise;
    throw new Error('Expected a foreign-key rejection, but the write succeeded.');
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== 'P2003') {
      throw error;
    }
  }
}

describe('TASK-DB-002 tenant integrity (integration)', () => {
  beforeAll(async () => {
    // Remove leftovers from an interrupted previous run, children first.
    await prisma.emergencyContact.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.employee.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.workLocation.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.position.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.department.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Tenant A', companyCode: 'ta-test' },
        { id: TENANT_B, name: 'Tenant B', companyCode: 'tb-test' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.emergencyContact.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.employee.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.workLocation.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.position.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.department.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
    await prisma.$disconnect();
  });

  it('accepts valid tenant references on all eight tables', async () => {
    const department = await prisma.department.create({ data: { tenantId: TENANT_A, name: 'Dept A' } });
    ids.department = department.id;
    const position = await prisma.position.create({ data: { tenantId: TENANT_A, name: 'Pos A' } });
    ids.position = position.id;
    const workLocation = await prisma.workLocation.create({
      data: { tenantId: TENANT_A, name: 'Loc A', latitude: -6.2, longitude: 106.8, gpsRadiusM: 100, timezone: 'Asia/Jakarta' },
    });
    ids.workLocation = workLocation.id;
    const employeeA = await prisma.employee.create({
      data: { tenantId: TENANT_A, employeeNo: 'E001', fullName: 'Emp A', joinDate: new Date('2026-01-01') },
    });
    ids.employeeA = employeeA.id;
    const employeeB = await prisma.employee.create({
      data: { tenantId: TENANT_B, employeeNo: 'E002', fullName: 'Emp B', joinDate: new Date('2026-01-01') },
    });
    ids.employeeB = employeeB.id;
    const user = await prisma.user.create({
      data: { tenantId: TENANT_A, email: 'a@example.test', passwordHash: 'hash' },
    });
    ids.user = user.id;
    const session = await prisma.session.create({
      data: { tenantId: TENANT_A, userId: user.id, refreshTokenHash: 'hash', familyId: '34343434-3434-3434-3434-343434343434', expiresAt: new Date(), absoluteExpiresAt: new Date() },
    });
    ids.session = session.id;
    const audit = await prisma.auditLog.create({ data: { tenantId: TENANT_A, action: 'test', entityType: 'x' } });
    ids.audit = audit.id;
    const emergency = await prisma.emergencyContact.create({
      data: { tenantId: TENANT_A, employeeId: employeeA.id, name: 'Contact A', phone: '0800' },
    });
    ids.emergency = emergency.id;

    expect([department, position, workLocation, employeeA, employeeB, user, session, audit, emergency]).toHaveLength(9);
  });

  it('rejects an invalid tenant on each of the eight tables', async () => {
    await expectForeignKeyRejection(
      prisma.user.create({ data: { tenantId: BOGUS_TENANT, email: 'n1@x.y', passwordHash: 'h' } }),
    );
    await expectForeignKeyRejection(
      prisma.session.create({ data: { tenantId: BOGUS_TENANT, userId: ids.user!, refreshTokenHash: 'h2', familyId: '34343434-3434-3434-3434-343434343434', expiresAt: new Date(), absoluteExpiresAt: new Date() } }),
    );
    await expectForeignKeyRejection(
      prisma.auditLog.create({ data: { tenantId: BOGUS_TENANT, action: 'a', entityType: 'x' } }),
    );
    await expectForeignKeyRejection(
      prisma.department.create({ data: { tenantId: BOGUS_TENANT, name: 'd' } }),
    );
    await expectForeignKeyRejection(
      prisma.position.create({ data: { tenantId: BOGUS_TENANT, name: 'p' } }),
    );
    await expectForeignKeyRejection(
      prisma.workLocation.create({ data: { tenantId: BOGUS_TENANT, name: 'w', latitude: 0, longitude: 0, gpsRadiusM: 100, timezone: 'Asia/Jakarta' } }),
    );
    await expectForeignKeyRejection(
      prisma.employee.create({ data: { tenantId: BOGUS_TENANT, employeeNo: 'E9', fullName: 'X', joinDate: new Date() } }),
    );
    await expectForeignKeyRejection(
      prisma.emergencyContact.create({ data: { tenantId: BOGUS_TENANT, employeeId: ids.employeeA!, name: 'X', phone: '0' } }),
    );
  });

  it('keeps platform audit events nullable but rejects invalid non-NULL audit tenants', async () => {
    const platform = await prisma.auditLog.create({ data: { tenantId: null, action: 'platform', entityType: 'x' } });
    expect(platform.tenantId).toBeNull();
    await prisma.auditLog.delete({ where: { id: platform.id } });

    await expectForeignKeyRejection(
      prisma.auditLog.create({ data: { tenantId: BOGUS_TENANT, action: 'bad', entityType: 'x' } }),
    );
  });

  it('rejects deleting a tenant that still has referencing rows', async () => {
    await expectForeignKeyRejection(prisma.tenant.delete({ where: { id: TENANT_A } }));
  });

  it('keeps cross-tenant composite relationships rejected', async () => {
    await expectForeignKeyRejection(
      prisma.user.create({
        data: { tenantId: TENANT_A, employeeId: ids.employeeB!, email: 'cross@x.y', passwordHash: 'h' },
      }),
    );
  });

  it('cascades a tenant id update across all eight tables and rolls back', async () => {
    const newTenantId = '13131313-1313-1313-1313-131313131313';
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('UPDATE tenants SET id = $1::uuid WHERE id = $2::uuid', newTenantId, TENANT_A);
        const counts = await Promise.all([
          tx.user.count({ where: { tenantId: newTenantId } }),
          tx.session.count({ where: { tenantId: newTenantId } }),
          tx.auditLog.count({ where: { tenantId: newTenantId } }),
          tx.department.count({ where: { tenantId: newTenantId } }),
          tx.position.count({ where: { tenantId: newTenantId } }),
          tx.workLocation.count({ where: { tenantId: newTenantId } }),
          tx.employee.count({ where: { tenantId: newTenantId } }),
          tx.emergencyContact.count({ where: { tenantId: newTenantId } }),
        ]);
        expect(counts).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
        throw new Error('rollback-test');
      }),
    ).rejects.toThrow('rollback-test');

    await expect(prisma.tenant.findUniqueOrThrow({ where: { id: TENANT_A } })).resolves.toBeTruthy();
  });
});
