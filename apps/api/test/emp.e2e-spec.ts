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
  throw new Error(
    'Refusing to run: DATABASE_URL must target a disposable test database (e.g. neo_hris_test).',
  );
}

const TENANT_A = '71717171-7171-7171-7171-717171717171';
const TENANT_B = '72727272-7272-7272-7272-727272727272';
const USER_ADMIN = '81818181-8181-8181-8181-818181818181';
const USER_HR = '82828282-8282-8282-8282-828282828282';
const USER_MANAGER = '83838383-8383-8383-8383-838383838383';
const USER_EMPLOYEE = '84848484-8484-8484-8484-848484848484';
const USER_B_ADMIN = '85858585-8585-8585-8585-858585858585';

const PASSWORD = 'CorrectHorseBatteryStaple!';
const TENANT_IDS = [TENANT_A, TENANT_B];

interface TokenResponse {
  access_token: string;
}

interface EmployeeBody {
  id: string;
  employee_no: string;
  full_name: string;
  email: string | null;
  status: string;
  deactivated_at: string | null;
  user_id: string | null;
  manager_id: string | null;
}

describe('Employee management MVP (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let managerEmployeeId: string;
  let employeeEmployeeId: string;
  let otherEmployeeId: string;
  let tenantBEmployeeId: string;
  let tenantBDepartmentId: string;

  let tenantContext: TenantContext;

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
  const loginAs = async (email: string, companyCode = 'emp-a-test'): Promise<string> => {
    const response = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    return (response.body as TokenResponse).access_token;
  };
  const createEmployee = (token: string, body: Record<string, unknown>) =>
    api().post('/api/v1/employees').set('Authorization', `Bearer ${token}`).send(body);
  const getEmployee = (token: string, id: string) =>
    api().get(`/api/v1/employees/${id}`).set('Authorization', `Bearer ${token}`);
  const patchEmployee = (token: string, id: string, body: Record<string, unknown>) =>
    api().patch(`/api/v1/employees/${id}`).set('Authorization', `Bearer ${token}`).send(body);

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

    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM emergency_contacts WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM departments WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Emp A', companyCode: 'emp-a-test' },
        { id: TENANT_B, name: 'Emp B', companyCode: 'emp-b-test' },
      ],
    });

    const joinDate = new Date('2026-01-01');
    const manager = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: { tenantId: TENANT_A, employeeNo: 'SEED-M', fullName: 'Manager Seed', joinDate },
      }),
    );
    const employee = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'SEED-E',
          fullName: 'Employee Seed',
          joinDate,
          managerId: manager.id,
        },
      }),
    );
    const other = await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.create({
        data: { tenantId: TENANT_A, employeeNo: 'SEED-O', fullName: 'Other Seed', joinDate },
      }),
    );
    const tenantBEmployee = await tenantContext.runAsync({ tenantId: TENANT_B }, () =>
      prisma.employee.create({
        data: { tenantId: TENANT_B, employeeNo: 'SEED-B', fullName: 'Tenant B Seed', joinDate },
      }),
    );
    const tenantBDepartment = await tenantContext.runAsync({ tenantId: TENANT_B }, () =>
      prisma.department.create({
        data: { tenantId: TENANT_B, name: 'B Department' },
      }),
    );

    managerEmployeeId = manager.id;
    employeeEmployeeId = employee.id;
    otherEmployeeId = other.id;
    tenantBEmployeeId = tenantBEmployee.id;
    tenantBDepartmentId = tenantBDepartment.id;

    const passwordHash = await argon2Hash(PASSWORD, ARGON2_OPTIONS);
    await prisma.user.createMany({
      data: [
        { id: USER_ADMIN, tenantId: TENANT_A, email: 'admin@example.test', passwordHash, role: 'COMPANY_ADMIN' },
        { id: USER_HR, tenantId: TENANT_A, email: 'hr@example.test', passwordHash, role: 'HR_ADMIN' },
        { id: USER_MANAGER, tenantId: TENANT_A, email: 'manager@example.test', passwordHash, role: 'MANAGER', employeeId: managerEmployeeId },
        { id: USER_EMPLOYEE, tenantId: TENANT_A, email: 'employee@example.test', passwordHash, role: 'EMPLOYEE', employeeId: employeeEmployeeId },
        { id: USER_B_ADMIN, tenantId: TENANT_B, email: 'badmin@example.test', passwordHash, role: 'COMPANY_ADMIN' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM emergency_contacts WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM departments WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await app.close();
  });

  it('creates an employee in the principal tenant and rejects a duplicate employee_no', async () => {
    const token = await loginAs('hr@example.test');
    const created = await createEmployee(token, {
      employee_no: 'EMP-100',
      full_name: 'New Employee',
      join_date: '2026-02-01',
    }).expect(201);
    const body = created.body as EmployeeBody;
    expect(body.employee_no).toBe('EMP-100');
    expect(body.user_id).toBeNull();
    expect(body.status).toBe('ACTIVE');

    const duplicate = await createEmployee(token, {
      employee_no: 'EMP-100',
      full_name: 'Duplicate',
      join_date: '2026-02-01',
    }).expect(409);
    expect(duplicate.body.code).toBe('EMP_DUPLICATE_EMPLOYEE_NO');
  });

  it('rejects invalid creation status and cross-tenant references', async () => {
    const token = await loginAs('hr@example.test');

    const invalidStatus = await createEmployee(token, {
      employee_no: 'EMP-101',
      full_name: 'Invalid Status',
      join_date: '2026-02-01',
      status: 'RESIGNED',
    }).expect(422);
    expect(invalidStatus.body.code).toBe('VALIDATION_FAILED');

    const crossTenant = await createEmployee(token, {
      employee_no: 'EMP-102',
      full_name: 'Cross Tenant Ref',
      join_date: '2026-02-01',
      department_id: tenantBDepartmentId,
    }).expect(422);
    expect(crossTenant.body.code).toBe('EMP_INVALID_REFERENCE');
  });

  it('lists tenant-scoped employees with filters and cursor pagination', async () => {
    const token = await loginAs('hr@example.test');
    for (const no of ['EMP-200', 'EMP-201', 'EMP-202']) {
      await createEmployee(token, {
        employee_no: no,
        full_name: `Listed ${no}`,
        join_date: '2026-03-01',
      }).expect(201);
    }

    const first = await api()
      .get('/api/v1/employees?limit=2&search=EMP-20')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(first.body.data).toHaveLength(2);
    expect(first.body.pagination.has_more).toBe(true);
    expect(first.body.pagination.next_cursor).toBeTruthy();

    const second = await api()
      .get(`/api/v1/employees?limit=2&search=EMP-20&cursor=${first.body.pagination.next_cursor}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(second.body.data).toHaveLength(1);

    const filtered = await api()
      .get('/api/v1/employees?status=ACTIVE&search=EMP-200')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(filtered.body.data[0].employee_no).toBe('EMP-200');

    const tenantBToken = await loginAs('badmin@example.test', 'emp-b-test');
    const tenantBList = await api()
      .get('/api/v1/employees')
      .set('Authorization', `Bearer ${tenantBToken}`)
      .expect(200);
    expect(tenantBList.body.data).toHaveLength(1);
    expect(tenantBList.body.data[0].employee_no).toBe('SEED-B');
  });

  it('enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report', async () => {
    const hrToken = await loginAs('hr@example.test');
    const employeeToken = await loginAs('employee@example.test');
    const managerToken = await loginAs('manager@example.test');

    await getEmployee(hrToken, employeeEmployeeId).expect(200);
    await getEmployee(hrToken, tenantBEmployeeId).expect(404);

    await getEmployee(employeeToken, employeeEmployeeId).expect(200);
    await getEmployee(employeeToken, otherEmployeeId).expect(403);

    await getEmployee(managerToken, employeeEmployeeId).expect(200);
    await getEmployee(managerToken, otherEmployeeId).expect(403);
    await getEmployee(managerToken, tenantBEmployeeId).expect(404);

    const listAsManager = (query: Record<string, string | number> = {}) => api()
      .get('/api/v1/employees').query(query)
      .set('Authorization', `Bearer ${managerToken}`).expect(200);
    const managerList = await listAsManager({ limit: 1 });
    expect(managerList.body.data).toHaveLength(1);
    expect(managerList.body.data[0].id).toBe(managerEmployeeId);
    expect(managerList.body.pagination).toEqual({ has_more: false, next_cursor: null });

    const beforeAllRows = Buffer.from(`2099-01-01T00:00:00.000Z|${employeeEmployeeId}`).toString('base64url');
    const afterAllRows = Buffer.from(`1970-01-01T00:00:00.000Z|${tenantBEmployeeId}`).toString('base64url');
    expect((await listAsManager({ cursor: beforeAllRows, limit: 100 })).body.data
      .map((employee: EmployeeBody) => employee.id)).toEqual([managerEmployeeId]);
    const excludedFilters: Record<string, string>[] = [
      { cursor: afterAllRows },
      { search: 'Employee Seed' },
      { department_id: tenantBDepartmentId },
      { status: 'RESIGNED' },
    ];
    for (const filter of excludedFilters) {
      expect((await listAsManager(filter)).body.data).toEqual([]);
    }

    await prisma.user.update({ where: { id: USER_MANAGER }, data: { employeeId: null } });
    try {
      expect((await listAsManager()).body).toEqual({
        data: [],
        pagination: { has_more: false, next_cursor: null },
      });
    } finally {
      await prisma.user.update({ where: { id: USER_MANAGER }, data: { employeeId: managerEmployeeId } });
    }
  });

  it('updates allowed fields, applies status deactivation, and blocks rehire', async () => {
    const token = await loginAs('hr@example.test');
    const created = await createEmployee(token, {
      employee_no: 'EMP-300',
      full_name: 'Status Target',
      join_date: '2026-04-01',
    }).expect(201);
    const id = (created.body as EmployeeBody).id;

    const updated = await patchEmployee(token, id, { full_name: 'Status Target Updated' }).expect(200);
    expect((updated.body as EmployeeBody).full_name).toBe('Status Target Updated');

    const deactivated = await patchEmployee(token, id, { status: 'INACTIVE' }).expect(200);
    expect((deactivated.body as EmployeeBody).deactivated_at).not.toBeNull();

    const rehire = await patchEmployee(token, id, { status: 'ACTIVE' }).expect(409);
    expect(rehire.body.code).toBe('EMP_INVALID_STATUS_TRANSITION');
  });

  it('rejects unauthorized updates and mass assignment', async () => {
    const employeeToken = await loginAs('employee@example.test');
    await patchEmployee(employeeToken, employeeEmployeeId, { full_name: 'Hacked' }).expect(403);

    const hrToken = await loginAs('hr@example.test');
    await patchEmployee(hrToken, employeeEmployeeId, { employee_no: 'CHANGED' }).expect(400);
    await patchEmployee(hrToken, employeeEmployeeId, { tenant_id: TENANT_B }).expect(400);
  });

  it('rejects manager self-assignment and cycles', async () => {
    const token = await loginAs('hr@example.test');

    const self = await patchEmployee(token, employeeEmployeeId, {
      manager_id: employeeEmployeeId,
    }).expect(422);
    expect(self.body.code).toBe('EMP_MANAGER_SELF');

    // Manager Seed currently manages Employee Seed; making the manager report to
    // the employee would create a cycle.
    await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.update({
        where: { id: managerEmployeeId },
        data: { managerId: employeeEmployeeId },
      }),
    );
    const cycle = await patchEmployee(token, employeeEmployeeId, {
      manager_id: managerEmployeeId,
    }).expect(422);
    expect(cycle.body.code).toBe('EMP_MANAGER_CYCLE');
    await tenantContext.runAsync({ tenantId: TENANT_A }, () =>
      prisma.employee.update({
        where: { id: managerEmployeeId },
        data: { managerId: null },
      }),
    );
  });

  it('rejects a duplicate work email within the tenant', async () => {
    const token = await loginAs('hr@example.test');
    const first = await createEmployee(token, {
      employee_no: 'EMP-400',
      full_name: 'Email One',
      join_date: '2026-05-01',
      email: 'dup@example.test',
    }).expect(201);
    await createEmployee(token, {
      employee_no: 'EMP-401',
      full_name: 'Email Two',
      join_date: '2026-05-01',
      email: 'dup@example.test',
    }).expect(409);

    const second = await createEmployee(token, {
      employee_no: 'EMP-402',
      full_name: 'Email Three',
      join_date: '2026-05-01',
      email: 'other@example.test',
    }).expect(201);
    const conflict = await patchEmployee(token, (second.body as EmployeeBody).id, {
      email: 'dup@example.test',
    }).expect(409);
    expect(conflict.body.code).toBe('EMP_DUPLICATE_EMAIL');
    expect((first.body as EmployeeBody).email).toBe('dup@example.test');
  });

  it('provisions an employee account that authenticates and completes forced change', async () => {
    const hrToken = await loginAs('hr@example.test');
    const adminToken = await loginAs('admin@example.test');
    const temporaryPassword = 'TemporaryPass!123';

    const denied = await api()
      .post(`/api/v1/employees/${otherEmployeeId}/account`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'provisioned@example.test', temporary_password: temporaryPassword })
      .expect(403);
    expect(denied.body.code).toBe('AUTH_FORBIDDEN');

    const invalidRole = await api()
      .post(`/api/v1/employees/${otherEmployeeId}/account`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        email: 'provisioned@example.test',
        temporary_password: temporaryPassword,
        role: 'MANAGER',
      })
      .expect(403);
    expect(invalidRole.body.code).toBe('AUTH_FORBIDDEN');

    const created = await api()
      .post(`/api/v1/employees/${otherEmployeeId}/account`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ email: 'Provisioned@Example.test', temporary_password: temporaryPassword })
      .expect(201);
    expect(created.body).toMatchObject({
      employee_id: otherEmployeeId,
      email: 'provisioned@example.test',
      role: 'EMPLOYEE',
      must_change_password: true,
    });
    expect(created.body.password_hash).toBeUndefined();

    const duplicate = await api()
      .post(`/api/v1/employees/${otherEmployeeId}/account`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ email: 'other-provision@example.test', temporary_password: temporaryPassword })
      .expect(409);
    expect(duplicate.body.code).toBe('EMP_USER_ALREADY_LINKED');

    const login = await api()
      .post('/api/v1/auth/login')
      .send({
        company_code: 'emp-a-test',
        email: 'provisioned@example.test',
        password: temporaryPassword,
      })
      .expect(200);
    expect(login.body.must_change_password).toBe(true);
    const access = (login.body as TokenResponse).access_token;

    const blocked = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${access}`)
      .expect(403);
    expect(blocked.body.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

    await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({ current_password: temporaryPassword, new_password: 'ChangedTemporary!123' })
      .expect(204);

    await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${access}`)
      .expect(200);
  });

  it('manages emergency contacts with self, tenant, and primary constraints', async () => {
    const employeeToken = await loginAs('employee@example.test');
    const hrToken = await loginAs('hr@example.test');
    const base = `/api/v1/employees/${employeeEmployeeId}/emergency-contacts`;

    const first = await api()
      .post(base)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Primary Contact', phone: '0800', relationship: 'Sibling', is_primary: true })
      .expect(201);
    const firstId = first.body.id as string;

    const second = await api()
      .post(base)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Second Contact', phone: '0801', is_primary: true })
      .expect(201);

    const listed = await api()
      .get(base)
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(200);
    const firstRow = listed.body.find((row: { id: string }) => row.id === firstId);
    expect(firstRow.is_primary).toBe(false);
    expect(listed.body.find((row: { id: string }) => row.id === second.body.id).is_primary).toBe(true);

    await api()
      .get(`/api/v1/employees/${otherEmployeeId}/emergency-contacts`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(403);

    await api()
      .get(`/api/v1/employees/${tenantBEmployeeId}/emergency-contacts`)
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(404);

    const updated = await api()
      .patch(`${base}/${firstId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ phone: '0899' })
      .expect(200);
    expect(updated.body.phone).toBe('0899');

    await api()
      .delete(`${base}/${firstId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(204);
    const afterDelete = await api()
      .get(base)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);
    expect(afterDelete.body.find((row: { id: string }) => row.id === firstId)).toBeUndefined();
  });

  it('keeps exactly one primary emergency contact under concurrent changes', async () => {
    const employeeToken = await loginAs('employee@example.test');
    const base = `/api/v1/employees/${employeeEmployeeId}/emergency-contacts`;

    const results = await Promise.all([
      api()
        .post(base)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Concurrent One', phone: '1', is_primary: true }),
      api()
        .post(base)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Concurrent Two', phone: '2', is_primary: true }),
    ]);
    expect(results.map((response) => response.status).sort()).toEqual([201, 201]);

    const listed = await api()
      .get(base)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);
    expect(listed.body.filter((row: { is_primary: boolean }) => row.is_primary)).toHaveLength(1);
  });

  it('allows only user:manage to reset a password in the tenant', async () => {
    const adminToken = await loginAs('admin@example.test');
    const hrToken = await loginAs('hr@example.test');
    const temporaryPassword = 'ResetTemporary!123';

    await api()
      .post(`/api/v1/users/${USER_EMPLOYEE}/password-reset`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ temporary_password: temporaryPassword })
      .expect(403);

    await api()
      .post(`/api/v1/users/${USER_B_ADMIN}/password-reset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ temporary_password: temporaryPassword })
      .expect(404);

    await api()
      .post(`/api/v1/users/${USER_EMPLOYEE}/password-reset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ temporary_password: temporaryPassword, reason: 'e2e' })
      .expect(204);

    await api()
      .post('/api/v1/auth/login')
      .send({ company_code: 'emp-a-test', email: 'employee@example.test', password: PASSWORD })
      .expect(401);

    const forced = await api()
      .post('/api/v1/auth/login')
      .send({
        company_code: 'emp-a-test',
        email: 'employee@example.test',
        password: temporaryPassword,
      })
      .expect(200);
    expect(forced.body.must_change_password).toBe(true);
  });
});
