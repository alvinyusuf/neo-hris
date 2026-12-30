process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.IP_HASH_SECRET ??= 'test-ip-hash-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import { EmployeeStatus } from '@prisma/client';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { AttService } from '../src/modules/att/att.service';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { MvpRole } from '../src/modules/sys/auth/permissions';
import { PrismaService } from '../src/prisma/prisma.service';
import { assertSafeSeedTarget } from '../src/scripts/seed-guard';

const target = assertSafeSeedTarget({
  databaseUrl: process.env.DATABASE_URL,
  allowSeed: 'true',
  nodeEnv: process.env.NODE_ENV,
});
if (target.databaseName !== 'neo_hris_test') {
  throw new Error('Dashboard tests require the designated disposable neo_hris_test database.');
}

const FIXTURE_IP = '192.0.2.53';
const PASSWORD = 'DashboardFixturePassword!1';
const UTC_TODAY = new Date('2025-01-06');
const JAKARTA_TODAY = new Date('2025-01-07');
const FOLLOWING_DAY = new Date('2025-01-08');
const DASHBOARD_NOW = new Date('2025-01-06T18:00:00.000Z');
const FIRST_IN = new Date('2025-01-06T17:15:00.000Z');
const SECOND_IN = new Date('2025-01-06T17:30:00.000Z');
const CLOCK_OUT = new Date('2025-01-06T17:45:00.000Z');
const SUMMARY = '/api/v1/dashboard/summary';

describe('Tenant dashboard summary (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;
  let restoreClock: (() => void) | undefined;
  let verifiedDatabase = false;
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const emptyTenant = randomUUID();
  const fixtureTenantIds = [tenantA, tenantB, emptyTenant];
  const code = (tenantId: string) => 'dash-' + tenantId;
  const email = (role: MvpRole) => role.toLowerCase() + '@dashboard.test';
  const tokens = new Map<string, string>();
  let leaveTypeId: string;

  function tenantScope<T>(tenantId: string, operation: () => Promise<T>): Promise<T> {
    return tenantContext.runAsync({ tenantId }, operation);
  }

  function summary(tenantId: string, role: MvpRole) {
    return request(app.getHttpServer())
      .get(SUMMARY)
      .set('Authorization', `Bearer ${tokens.get(tenantId + role)}`);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.use((req: object, _res: unknown, next: () => void) => {
      Object.defineProperty(req, 'ip', { value: FIXTURE_IP });
      next();
    });
    await app.init();
    prisma = app.get(PrismaService);
    tenantContext = app.get(TenantContext);
    expect(await prisma.$queryRaw`SELECT current_database() AS name`).toEqual([{ name: 'neo_hris_test' }]);
    verifiedDatabase = true;

    await prisma.tenant.createMany({
      data: [
        { id: tenantA, companyCode: code(tenantA), name: 'Dashboard A', defaultTimezone: 'Asia/Jakarta' },
        { id: tenantB, companyCode: code(tenantB), name: 'Dashboard B', defaultTimezone: 'UTC' },
        { id: emptyTenant, companyCode: code(emptyTenant), name: 'Dashboard Empty' },
      ],
    });

    const employee = (tenantId: string, employeeNo: string, status: EmployeeStatus, managerId?: string) =>
      tenantScope(tenantId, () => prisma.employee.create({
        data: { tenantId, employeeNo, fullName: employeeNo, joinDate: new Date('2024-01-01'), status, managerId },
      }));
    const manager = await employee(tenantA, 'DASH-MGR', 'ACTIVE');
    const report = await employee(tenantA, 'DASH-REP', 'PROBATION', manager.id);
    const outOnly = await employee(tenantA, 'DASH-OUT', 'CONTRACT');
    await employee(tenantA, 'DASH-RES', 'RESIGNED');
    await employee(tenantA, 'DASH-INA', 'INACTIVE');
    const secondTenantEmployee = await employee(tenantB, 'DASH-B', 'ACTIVE');

    await tenantScope(tenantA, async () => {
      await prisma.attendanceEvent.createMany({
        data: [
          { tenantId: tenantA, employeeId: report.id, type: 'IN', occurredAt: FIRST_IN, idempotencyKey: 'dashboard-in-1' },
          { tenantId: tenantA, employeeId: report.id, type: 'IN', occurredAt: SECOND_IN, idempotencyKey: 'dashboard-in-2' },
          { tenantId: tenantA, employeeId: report.id, type: 'OUT', occurredAt: CLOCK_OUT, idempotencyKey: 'dashboard-out' },
        ],
      });
      await prisma.attendanceDay.createMany({
        data: [
          { tenantId: tenantA, employeeId: manager.id, workDate: JAKARTA_TODAY, firstClockInAt: SECOND_IN },
          { tenantId: tenantA, employeeId: report.id, workDate: JAKARTA_TODAY, firstClockInAt: FIRST_IN, lastClockOutAt: CLOCK_OUT, isLate: true, lateMinutes: 4 },
          { tenantId: tenantA, employeeId: outOnly.id, workDate: JAKARTA_TODAY, lastClockOutAt: CLOCK_OUT },
          { tenantId: tenantA, employeeId: outOnly.id, workDate: UTC_TODAY, firstClockInAt: UTC_TODAY, isLate: true, lateMinutes: 6 },
          { tenantId: tenantA, employeeId: outOnly.id, workDate: FOLLOWING_DAY, firstClockInAt: FOLLOWING_DAY, isLate: true, lateMinutes: 3 },
        ],
      });
      const leaveType = await prisma.leaveType.create({
        data: { tenantId: tenantA, name: 'Dashboard leave', code: 'DASH', deductsBalance: false },
      });
      leaveTypeId = leaveType.id;
      await prisma.leaveRequest.createMany({
        data: [
          { id: randomUUID(), tenantId: tenantA, employeeId: report.id, leaveTypeId: leaveType.id, startDate: UTC_TODAY, endDate: UTC_TODAY, workingDays: 1, status: 'APPROVED' },
          { id: randomUUID(), tenantId: tenantA, employeeId: report.id, leaveTypeId: leaveType.id, startDate: JAKARTA_TODAY, endDate: JAKARTA_TODAY, workingDays: 1, status: 'PENDING' },
          { id: randomUUID(), tenantId: tenantA, employeeId: outOnly.id, leaveTypeId: leaveType.id, startDate: FOLLOWING_DAY, endDate: FOLLOWING_DAY, workingDays: 1, status: 'PENDING' },
        ],
      });
    });
    await tenantScope(tenantB, async () => {
      await prisma.attendanceDay.create({
        data: { tenantId: tenantB, employeeId: secondTenantEmployee.id, workDate: UTC_TODAY, firstClockInAt: FIRST_IN, isLate: true, lateMinutes: 4 },
      });
      const type = await prisma.leaveType.create({
        data: { tenantId: tenantB, name: 'Dashboard leave', code: 'DASH', deductsBalance: false },
      });
      await prisma.leaveRequest.create({
        data: {
          id: randomUUID(), tenantId: tenantB, employeeId: secondTenantEmployee.id, leaveTypeId: type.id,
          startDate: UTC_TODAY, endDate: UTC_TODAY, workingDays: 1,
        },
      });
    });

    const passwordHash = await hash(PASSWORD, ARGON2_OPTIONS);
    const accounts: { tenantId: string; role: MvpRole; employeeId?: string }[] = [
      { tenantId: tenantA, role: 'COMPANY_ADMIN' },
      { tenantId: tenantA, role: 'HR_ADMIN' },
      { tenantId: tenantA, role: 'MANAGER', employeeId: manager.id },
      { tenantId: tenantA, role: 'EMPLOYEE', employeeId: report.id },
      { tenantId: tenantB, role: 'HR_ADMIN' },
      { tenantId: emptyTenant, role: 'HR_ADMIN' },
    ];
    await prisma.user.createMany({
      data: accounts.map((account) => ({ ...account, email: email(account.role), passwordHash })),
    });
    for (const { tenantId, role } of accounts) {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('X-Auth-Transport', 'api')
        .send({ company_code: code(tenantId), email: email(role), password: PASSWORD })
        .expect(200);
      tokens.set(tenantId + role, login.body.access_token as string);
    }

    // Fix only the summary's as-of instant. Session validity and leave approval
    // continue to use their original clocks; ATT still resolves each tenant date.
    const attendance = app.get(AttService);
    const realCount = attendance.countDashboardAttendance.bind(attendance);
    const clock = jest.spyOn(attendance, 'countDashboardAttendance')
      .mockImplementation((tenantId) => realCount(tenantId, DASHBOARD_NOW));
    restoreClock = () => clock.mockRestore();
  });

  afterAll(async () => {
    restoreClock?.();
    try {
      if (!verifiedDatabase) return;
      for (const tenantId of fixtureTenantIds) {
        await tenantScope(tenantId, async () => {
          await prisma.attendanceEvent.deleteMany({ where: { tenantId } });
          await prisma.attendanceDay.deleteMany({ where: { tenantId } });
          await prisma.leaveRequest.deleteMany({ where: { tenantId } });
          await prisma.leaveType.deleteMany({ where: { tenantId } });
          await prisma.auditLog.deleteMany({ where: { tenantId } });
          await prisma.session.deleteMany({ where: { tenantId } });
          await prisma.user.deleteMany({ where: { tenantId } });
          await prisma.employee.deleteMany({ where: { tenantId } });
          await prisma.authAttemptEvent.deleteMany({ where: { tenantId } });
          await prisma.authAttempt.deleteMany({ where: { tenantId } });
          await prisma.tenant.deleteMany({ where: { id: tenantId } });
        });
      }
      const keyHash = createHmac('sha256', process.env.IP_HASH_SECRET!).update(FIXTURE_IP).digest('hex');
      await prisma.ipRateLimit.deleteMany({ where: { keyHash } });
    } finally {
      await app?.close();
    }
  });

  it('uses each tenant’s work date and counts daily projections rather than individual event rows', async () => {
    const first = { employee_count: 3, present_today: 2, late_today: 1, pending_leave_requests: 2 };
    await summary(tenantA, 'COMPANY_ADMIN').expect(200, first);
    await summary(tenantA, 'HR_ADMIN').expect(200, first);
    await summary(tenantB, 'HR_ADMIN').expect(200, {
      employee_count: 1, present_today: 1, late_today: 1, pending_leave_requests: 1,
    });
  });

  it('rejects caller-supplied tenant context before returning counts', async () => {
    for (const spoof of [
      summary(tenantA, 'HR_ADMIN').query({ tenant_id: tenantB }),
      summary(tenantA, 'HR_ADMIN').set('X-Tenant-Id', tenantB),
      summary(tenantA, 'HR_ADMIN').send({ tenant_id: tenantB }),
    ]) {
      const response = await spoof.expect(400);
      expect(response.body.code).toBe('TENANT_CONTEXT_FORBIDDEN');
    }
  });

  it('returns four zero counts for an empty authenticated tenant', async () => {
    await summary(emptyTenant, 'HR_ADMIN').expect(200, {
      employee_count: 0, present_today: 0, late_today: 0, pending_leave_requests: 0,
    });
  });

  it('denies unauthenticated requests and the Manager and Employee roles', async () => {
    await request(app.getHttpServer()).get(SUMMARY).expect(401);
    await summary(tenantA, 'MANAGER').expect(403);
    await summary(tenantA, 'EMPLOYEE').expect(403);
  });

  it('counts a new pending request until approval without changing other indicators', async () => {
    const attendance = { employee_count: 3, present_today: 2, late_today: 1 };
    await summary(tenantA, 'HR_ADMIN').expect(200, { ...attendance, pending_leave_requests: 2 });

    const submission = await request(app.getHttpServer())
      .post('/api/v1/leave/requests')
      .set('Authorization', `Bearer ${tokens.get(tenantA + 'EMPLOYEE')}`)
      .send({ leave_type_id: leaveTypeId, start_date: '2025-01-09', end_date: '2025-01-09' })
      .expect(201);
    expect(submission.body.status).toBe('PENDING');
    await summary(tenantA, 'HR_ADMIN').expect(200, { ...attendance, pending_leave_requests: 3 });

    const approval = await request(app.getHttpServer())
      .post(`/api/v1/leave/requests/${submission.body.id}/approve`)
      .set('Authorization', `Bearer ${tokens.get(tenantA + 'MANAGER')}`)
      .send({})
      .expect(200);
    expect(approval.body.status).toBe('APPROVED');
    await summary(tenantA, 'HR_ADMIN').expect(200, { ...attendance, pending_leave_requests: 2 });
  });
});
