import { hash } from '@node-rs/argon2';
import { Prisma, PrismaClient } from '@prisma/client';
import { assertSafeSeedTarget } from './seed-guard';

/**
 * Deterministic local demo fixture. NON-PRODUCTION ONLY.
 * Requires ALLOW_DEMO_SEED=true and DATABASE_URL naming neo_hris_test/e2e.
 * Use --insert-only for a newly migrated, empty neo_hris_test database.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const LOCATION = '00000000-0000-4000-8000-000000000002';
const MANAGER_EMP = '00000000-0000-4000-8000-000000000003';
const EMPLOYEE_EMP = '00000000-0000-4000-8000-000000000004';
const LEAVE_TYPE = '00000000-0000-4000-8000-000000000005';
const PASSWORD = 'DemoPassword!123';

const prisma = new PrismaClient();

async function cleanup(tx: Prisma.TransactionClient): Promise<void> {
  const existing = await tx.tenant.findUnique({ where: { id: TENANT } });
  if (existing && existing.companyCode !== 'demo') {
    throw new Error('Refusing to seed: the fixture tenant id belongs to another company code.');
  }
  const byCode = await tx.tenant.findUnique({ where: { companyCode: 'demo' } });
  if (byCode && byCode.id !== TENANT) {
    throw new Error('Refusing to seed: company code "demo" belongs to a different tenant id.');
  }

  for (const table of [
    'leave_balance_transactions',
    'leave_requests',
    'leave_balances',
    'leave_types',
    'attendance_events',
    'attendance_days',
    'emergency_contacts',
    'auth_attempt_events',
    'auth_attempts',
    'sessions',
    'users',
    'audit_logs',
    'employees',
    'work_locations',
    'holidays',
  ]) {
    await tx.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = $1::uuid`, TENANT);
  }
  await tx.$executeRawUnsafe('DELETE FROM tenants WHERE id = $1::uuid', TENANT);
}

async function main(): Promise<void> {
  const target = assertSafeSeedTarget({
    databaseUrl: process.env.DATABASE_URL,
    allowSeed: process.env.ALLOW_DEMO_SEED,
    nodeEnv: process.env.NODE_ENV,
  });
  const passwordHash = await hash(PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const insertOnly = process.argv.includes('--insert-only');

  await prisma.$transaction(async (tx) => {
    if (insertOnly) {
      if (target.databaseName !== 'neo_hris_test' || await tx.tenant.count() !== 0) {
        throw new Error('Refusing insert-only seed: expected an empty neo_hris_test database.');
      }
    } else {
      await cleanup(tx);
    }
    const leaveYear = new Date().getUTCFullYear();

    await tx.tenant.create({ data: { id: TENANT, name: 'Demo Company', companyCode: 'demo' } });
    await tx.workLocation.create({
      data: {
        id: LOCATION,
        tenantId: TENANT,
        name: 'Demo HQ',
        latitude: -6.2,
        longitude: 106.8,
        gpsRadiusM: 100,
        gpsAccuracyThresholdM: 50,
        timezone: 'Asia/Jakarta',
      },
    });
    await tx.employee.createMany({
      data: [
        {
          id: MANAGER_EMP,
          tenantId: TENANT,
          employeeNo: 'DEMO-MGR',
          fullName: 'Demo Manager',
          joinDate: new Date('2026-01-01'),
          workLocationId: LOCATION,
        },
        {
          id: EMPLOYEE_EMP,
          tenantId: TENANT,
          employeeNo: 'DEMO-EMP',
          fullName: 'Demo Employee',
          joinDate: new Date('2026-01-01'),
          workLocationId: LOCATION,
          managerId: MANAGER_EMP,
        },
      ],
    });
    await tx.user.createMany({
      data: [
        { tenantId: TENANT, email: 'admin@demo.test', passwordHash, role: 'COMPANY_ADMIN' },
        { tenantId: TENANT, email: 'hr@demo.test', passwordHash, role: 'HR_ADMIN' },
        {
          tenantId: TENANT,
          email: 'manager@demo.test',
          passwordHash,
          role: 'MANAGER',
          employeeId: MANAGER_EMP,
        },
        {
          tenantId: TENANT,
          email: 'employee@demo.test',
          passwordHash,
          role: 'EMPLOYEE',
          employeeId: EMPLOYEE_EMP,
        },
      ],
    });
    await tx.leaveType.create({
      data: { id: LEAVE_TYPE, tenantId: TENANT, name: 'Annual Leave', code: 'ANNUAL' },
    });
    await tx.leaveBalance.create({
      data: {
        tenantId: TENANT,
        employeeId: EMPLOYEE_EMP,
        leaveTypeId: LEAVE_TYPE,
        leaveYear,
        entitlementDays: 12,
      },
    });
  });

  process.stdout.write(`demo fixture ready in ${target.databaseName} (local only)\n`);
}

main()
  .catch((error) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
