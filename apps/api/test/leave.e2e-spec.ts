process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash as argon2Hash } from '@node-rs/argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';
if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error('Refusing to run: DATABASE_URL must target a disposable test database.');
}

const TENANT_A = 'c9c9c9c9-c9c9-c9c9-c9c9-c9c9c9c9c9c9';
const TENANT_B = 'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0';
const TENANT_IDS = [TENANT_A, TENANT_B];
const PASSWORD = 'CorrectHorseBatteryStaple!';

interface TokenResponse {
  access_token: string;
}

describe('Leave management MVP (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;
  let leaveTypeId: string;
  const employeeIds: Record<string, string> = {};

  const api = () => {
    const agent = request(app.getHttpServer());
    const withTransport = <T extends { set(field: string, value: string): T }>(test: T): T =>
      test.set('X-Auth-Transport', 'api');
    return {
      get: (path: string) => withTransport(agent.get(path)),
      post: (path: string) => withTransport(agent.post(path)),
      patch: (path: string) => withTransport(agent.patch(path)),
      delete: (path: string) => withTransport(agent.delete(path)),
    };
  };

  const loginAs = async (email: string, companyCode = 'lev-a-test'): Promise<string> => {
    const response = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    return (response.body as TokenResponse).access_token;
  };

  const createRequest = (token: string, start: string, end: string) =>
    api()
      .post('/api/v1/leave/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ leave_type_id: leaveTypeId, start_date: start, end_date: end });

  const balanceFor = async (token: string, employeeId: string) => {
    const response = await api()
      .get(`/api/v1/leave/balances?employee_id=${employeeId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    return response.body.data[0];
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.ipRateLimit.deleteMany();
    tenantContext = app.get(TenantContext);

    for (const table of [
      'leave_balance_transactions',
      'leave_requests',
      'leave_balances',
      'leave_types',
    ]) {
      await prisma.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`, TENANT_IDS);
    }
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe('DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])', TENANT_IDS);
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Leave A', companyCode: 'lev-a-test' },
        { id: TENANT_B, name: 'Leave B', companyCode: 'lev-b-test' },
      ],
    });

    const joinDate = new Date('2026-01-01');
    const createEmployee = (tenantId: string, employeeNo: string, managerId?: string) =>
      tenantContext.runAsync({ tenantId }, () =>
        prisma.employee.create({
          data: { tenantId, employeeNo, fullName: employeeNo, joinDate, managerId },
        }),
      );
    const manager = await createEmployee(TENANT_A, 'LEV-MGR');
    const subordinate = await createEmployee(TENANT_A, 'LEV-SUB', manager.id);
    const solo = await createEmployee(TENANT_A, 'LEV-SOLO');
    const tenantB = await createEmployee(TENANT_B, 'LEV-B');
    employeeIds.manager = manager.id;
    employeeIds.subordinate = subordinate.id;
    employeeIds.solo = solo.id;

    const passwordHash = await argon2Hash(PASSWORD, ARGON2_OPTIONS);
    await prisma.user.createMany({
      data: [
        { tenantId: TENANT_A, email: 'lev-mgr@example.test', passwordHash, role: 'MANAGER', employeeId: manager.id },
        { tenantId: TENANT_A, email: 'lev-sub@example.test', passwordHash, role: 'EMPLOYEE', employeeId: subordinate.id },
        { tenantId: TENANT_A, email: 'lev-solo@example.test', passwordHash, role: 'EMPLOYEE', employeeId: solo.id },
        { tenantId: TENANT_A, email: 'lev-hr@example.test', passwordHash, role: 'HR_ADMIN' },
        { tenantId: TENANT_A, email: 'lev-admin@example.test', passwordHash, role: 'COMPANY_ADMIN' },
        { tenantId: TENANT_B, email: 'lev-bhr@example.test', passwordHash, role: 'HR_ADMIN', employeeId: tenantB.id },
      ],
    });
  });

  afterAll(async () => {
    for (const table of [
      'leave_balance_transactions',
      'leave_requests',
      'leave_balances',
      'leave_types',
    ]) {
      await prisma.$executeRawUnsafe(`DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`, TENANT_IDS);
    }
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe('DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])', TENANT_IDS);
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await app.close();
  });

  it('creates and lists leave types', async () => {
    const hr = await loginAs('lev-hr@example.test');
    const created = await api()
      .post('/api/v1/leave/types')
      .set('Authorization', `Bearer ${hr}`)
      .send({ name: 'Annual Leave', code: 'ANNUAL' })
      .expect(201);
    leaveTypeId = created.body.id;

    const employee = await loginAs('lev-solo@example.test');
    const listed = await api()
      .get('/api/v1/leave/types')
      .set('Authorization', `Bearer ${employee}`)
      .expect(200);
    expect(listed.body.data.some((row: { id: string }) => row.id === leaveTypeId)).toBe(true);
  });

  it('rejects invalid ranges, weekend-only ranges, overlaps, and insufficient balance', async () => {
    const token = await loginAs('lev-solo@example.test');

    const invalid = await createRequest(token, '2026-03-05', '2026-03-02').expect(422);
    expect(invalid.body.code).toBe('LEV_INVALID_RANGE');

    const weekend = await createRequest(token, '2026-03-07', '2026-03-08').expect(422);
    expect(weekend.body.code).toBe('LEV_NO_WORKING_DAY');

    await createRequest(token, '2026-03-02', '2026-03-04').expect(201);
    const overlap = await createRequest(token, '2026-03-03', '2026-03-05').expect(422);
    expect(overlap.body.code).toBe('LEV_OVERLAP');

    const insufficient = await createRequest(token, '2026-04-01', '2026-04-30').expect(422);
    expect(insufficient.body.code).toBe('LEV_INSUFFICIENT_BALANCE');
  });

  it('reserves balance on submit and moves pending to used on HR fallback approval', async () => {
    const hr = await loginAs('lev-hr@example.test');
    const solo = await loginAs('lev-solo@example.test');
    const pending = await balanceFor(hr, employeeIds.solo!);
    expect(pending.pending_days).toBe(3);
    expect(pending.available_days).toBe(9);

    const requests = await api()
      .get(`/api/v1/leave/requests?employee_id=${employeeIds.solo}`)
      .set('Authorization', `Bearer ${hr}`)
      .expect(200);
    const requestId = requests.body.data.find((row: { status: string }) => row.status === 'PENDING').id;

    await api()
      .post(`/api/v1/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${hr}`)
      .send({})
      .expect(200);

    const approved = await balanceFor(hr, employeeIds.solo!);
    expect(approved.used_days).toBe(3);
    expect(approved.pending_days).toBe(0);
    expect(approved.available_days).toBe(9);

    const duplicate = await api()
      .post(`/api/v1/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${hr}`)
      .send({})
      .expect(409);
    expect(duplicate.body.code).toBe('LEV_INVALID_STATE');

    const ledger = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.leaveBalanceTransaction.findMany({
        where: { leaveBalanceId: approved.id },
        orderBy: { createdAt: 'asc' },
      }),
    );
    expect(ledger.map((row) => row.idempotencyKey)).toEqual(
      expect.arrayContaining([`submit:${requestId}`, `approve:${requestId}:pending`, `approve:${requestId}:used`]),
    );
    expect(Number(ledger.find((row) => row.idempotencyKey === `approve:${requestId}:used`)!.deltaDays)).toBe(3);
  });

  it('enforces manager scope, self-approval, employee ownership, and cross-tenant isolation', async () => {
    const manager = await loginAs('lev-mgr@example.test');
    const subordinate = await loginAs('lev-sub@example.test');
    const solo = await loginAs('lev-solo@example.test');
    const tenantBhr = await loginAs('lev-bhr@example.test', 'lev-b-test');

    const created = await createRequest(subordinate, '2026-05-04', '2026-05-06').expect(201);
    const requestId = created.body.id;

    const notApprover = await api()
      .post(`/api/v1/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${manager}`)
      .send({})
      .expect(200);
    expect(notApprover.body.status).toBe('APPROVED');

    await api()
      .get(`/api/v1/leave/requests/${requestId}`)
      .set('Authorization', `Bearer ${solo}`)
      .expect(403);

    await api()
      .get(`/api/v1/leave/requests/${requestId}`)
      .set('Authorization', `Bearer ${tenantBhr}`)
      .expect(404);

    const managerOwn = await createRequest(manager, '2026-10-05', '2026-10-06').expect(201);
    const self = await api()
      .post(`/api/v1/leave/requests/${managerOwn.body.id}/approve`)
      .set('Authorization', `Bearer ${manager}`)
      .send({})
      .expect(403);
    expect(self.body.code).toBe('LEV_SELF_APPROVAL');
  });

  it('rejects and cancels requests with exactly-once balance release', async () => {
    const hr = await loginAs('lev-hr@example.test');
    const subordinate = await loginAs('lev-sub@example.test');
    const manager = await loginAs('lev-mgr@example.test');

    const rejectedRequest = await createRequest(subordinate, '2026-06-01', '2026-06-03').expect(201);
    const beforeReject = await balanceFor(hr, employeeIds.subordinate!);
    await api()
      .post(`/api/v1/leave/requests/${rejectedRequest.body.id}/reject`)
      .set('Authorization', `Bearer ${manager}`)
      .send({ note: 'not enough coverage' })
      .expect(200);
    const afterReject = await balanceFor(hr, employeeIds.subordinate!);
    expect(afterReject.pending_days).toBe(Number(beforeReject.pending_days) - 3);
    expect(afterReject.used_days).toBe(Number(beforeReject.used_days));

    const pendingCancel = await createRequest(subordinate, '2026-07-06', '2026-07-08').expect(201);
    await api()
      .post(`/api/v1/leave/requests/${pendingCancel.body.id}/cancel`)
      .set('Authorization', `Bearer ${subordinate}`)
      .send({})
      .expect(200);

    const approved = await createRequest(subordinate, '2026-08-03', '2026-08-05').expect(201);
    await api()
      .post(`/api/v1/leave/requests/${approved.body.id}/approve`)
      .set('Authorization', `Bearer ${manager}`)
      .send({})
      .expect(200);
    const beforeAdminCancel = await balanceFor(hr, employeeIds.subordinate!);
    await api()
      .post(`/api/v1/leave/requests/${approved.body.id}/cancel`)
      .set('Authorization', `Bearer ${hr}`)
      .send({ reason: 'admin cancellation' })
      .expect(200);
    const afterAdminCancel = await balanceFor(hr, employeeIds.subordinate!);
    expect(afterAdminCancel.used_days).toBe(Number(beforeAdminCancel.used_days) - 3);
  });

  it('prevents double deduction under concurrent approval', async () => {
    const hr = await loginAs('lev-hr@example.test');
    const subordinate = await loginAs('lev-sub@example.test');
    const manager = await loginAs('lev-mgr@example.test');

    const created = await createRequest(subordinate, '2026-09-07', '2026-09-09').expect(201);
    const before = await balanceFor(hr, employeeIds.subordinate!);

    const responses = await Promise.all([
      api()
        .post(`/api/v1/leave/requests/${created.body.id}/approve`)
        .set('Authorization', `Bearer ${manager}`)
        .send({}),
      api()
        .post(`/api/v1/leave/requests/${created.body.id}/approve`)
        .set('Authorization', `Bearer ${manager}`)
        .send({}),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);

    const after = await balanceFor(hr, employeeIds.subordinate!);
    expect(Number(after.used_days)).toBe(Number(before.used_days) + 3);
  });

  it('excludes tenant holidays from working days without affecting other tenants', async () => {
    const hr = await loginAs('lev-hr@example.test');
    const employee = await loginAs('lev-solo@example.test');

    const created = await api()
      .post('/api/v1/holidays')
      .set('Authorization', `Bearer ${hr}`)
      .send({ holiday_date: '2026-12-25', name: 'Christmas' })
      .expect(201);

    const listed = await api()
      .get('/api/v1/holidays')
      .set('Authorization', `Bearer ${employee}`)
      .expect(200);
    expect(listed.body.data.some((row: { holiday_date: string }) => row.holiday_date === '2026-12-25')).toBe(true);

    const duplicate = await api()
      .post('/api/v1/holidays')
      .set('Authorization', `Bearer ${hr}`)
      .send({ holiday_date: '2026-12-25', name: 'Christmas again' })
      .expect(409);
    expect(duplicate.body.code).toBe('CONFLICT');

    // 2026-12-24 (Thu), 25 (Fri holiday), 28 (Mon) => 2 working days.
    const request = await createRequest(employee, '2026-12-24', '2026-12-28').expect(201);
    expect(request.body.working_days).toBe(2);

    const tenantBHr = await loginAs('lev-bhr@example.test', 'lev-b-test');
    const tenantBHolidays = await api()
      .get('/api/v1/holidays')
      .set('Authorization', `Bearer ${tenantBHr}`)
      .expect(200);
    expect(tenantBHolidays.body.data).toHaveLength(0);

    await api()
      .delete(`/api/v1/holidays/${created.body.id}`)
      .set('Authorization', `Bearer ${employee}`)
      .expect(403);
    await api()
      .delete(`/api/v1/holidays/${created.body.id}`)
      .set('Authorization', `Bearer ${hr}`)
      .expect(204);
  });
});
