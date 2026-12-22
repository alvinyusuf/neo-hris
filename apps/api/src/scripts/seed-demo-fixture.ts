import { hash } from '@node-rs/argon2';
import { PrismaClient } from '@prisma/client';

/**
 * Deterministic local demo fixture. NON-PRODUCTION ONLY.
 * Requires ALLOW_DEMO_SEED=true and a localhost DATABASE_URL.
 *
 *   pnpm --filter @neo-hris/api seed:demo
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const LOCATION = '00000000-0000-4000-8000-000000000002';
const MANAGER_EMP = '00000000-0000-4000-8000-000000000003';
const EMPLOYEE_EMP = '00000000-0000-4000-8000-000000000004';
const LEAVE_TYPE = '00000000-0000-4000-8000-000000000005';
const PASSWORD = 'DemoPassword!123';

const prisma = new PrismaClient();

async function cleanup(): Promise<void> {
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
    await prisma.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = $1::uuid`, TENANT);
  }
  await prisma.$executeRawUnsafe('DELETE FROM tenants WHERE id = $1::uuid', TENANT);
}

async function main(): Promise<void> {
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Refusing to seed: set ALLOW_DEMO_SEED=true.');
  }
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (!/(localhost|127\.0\.0\.1)/.test(databaseUrl)) {
    throw new Error('Refusing to seed: DATABASE_URL must point at a local development database.');
  }

  await cleanup();
  const passwordHash = await hash(PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

  await prisma.tenant.create({ data: { id: TENANT, name: 'Demo Company', companyCode: 'demo' } });
  await prisma.workLocation.create({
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
  await prisma.employee.createMany({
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
  await prisma.user.createMany({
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
  await prisma.leaveType.create({
    data: { id: LEAVE_TYPE, tenantId: TENANT, name: 'Annual Leave', code: 'ANNUAL' },
  });
  await prisma.leaveBalance.create({
    data: {
      tenantId: TENANT,
      employeeId: EMPLOYEE_EMP,
      leaveTypeId: LEAVE_TYPE,
      leaveYear: 2026,
      entitlementDays: 12,
    },
  });

  process.stdout.write('demo fixture ready (local only)\n');
}

main()
  .catch((error) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
