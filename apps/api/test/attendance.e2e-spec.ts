process.env.JWT_SECRET ??= 'test-jwt-secret';
process.env.AUTH_IDENTITY_KEYS ??= JSON.stringify({ 1: Buffer.alloc(32, 7).toString('base64') });
process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION ??= '1';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash as argon2Hash } from '@node-rs/argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TenantContext } from '../src/common/tenant/tenant-context';
import { AttendanceRetentionService } from '../src/modules/att/att.retention';
import { ARGON2_OPTIONS } from '../src/modules/sys/auth/auth.constants';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL ?? '';
if (!/_test(\?|$)/.test(databaseUrl) || /\/neo_hris(\?|$)/.test(databaseUrl)) {
  throw new Error('Refusing to run: DATABASE_URL must target a disposable test database.');
}

const TENANT_A = 'e5e5e5e5-e5e5-e5e5-e5e5-e5e5e5e5e5e5';
const TENANT_B = 'f6f6f6f6-f6f6-f6f6-f6f6-f6f6f6f6f6f6';
const TENANT_IDS = [TENANT_A, TENANT_B];
const PASSWORD = 'CorrectHorseBatteryStaple!';

let sequence = 0;
const nextKey = () => `idem-key-${Date.now()}-${(sequence += 1)}`;

const localDate = (date: Date, timeZone: string): string => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
};

describe('Attendance MVP (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;

  const ids = {
    employeeA: '',
    employeeB: '',
    employeeM: '',
    employeeLate: '',
    employeeNotLate: '',
    locationA: '',
    locationB: '',
    locationM: '',
    userA: '',
    userB: '',
    userM: '',
    userLate: '',
    userNotLate: '',
    userHr: '',
    userBhr: '',
  };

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

  const loginAs = async (email: string, companyCode = 'att-a-test'): Promise<string> => {
    const response = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    return response.body.access_token as string;
  };

  const clock = (token: string, path: 'clock-in' | 'clock-out', body: Record<string, unknown>, key = nextKey()) =>
    api()
      .post(`/api/v1/attendance/${path}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key)
      .send(body);

  const asTenant = <T>(tenantId: string, fn: () => Promise<T>) =>
    tenantContext.runAsync({ tenantId }, fn);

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

    for (const table of ['attendance_events', 'attendance_days']) {
      await prisma.$executeRawUnsafe(
        `DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`,
        TENANT_IDS,
      );
    }
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM work_locations WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Attendance A', companyCode: 'att-a-test' },
        { id: TENANT_B, name: 'Attendance B', companyCode: 'att-b-test' },
      ],
    });

    const locationA = await asTenant(TENANT_A, () =>
      prisma.workLocation.create({
        data: {
          tenantId: TENANT_A,
          name: 'Jakarta Office',
          latitude: -6.2,
          longitude: 106.8,
          gpsRadiusM: 100,
          gpsAccuracyThresholdM: 50,
          timezone: 'Asia/Jakarta',
        },
      }),
    );
    const locationM = await asTenant(TENANT_A, () =>
      prisma.workLocation.create({
        data: {
          tenantId: TENANT_A,
          name: 'Makassar Office',
          latitude: -6.2,
          longitude: 106.8,
          gpsRadiusM: 100,
          gpsAccuracyThresholdM: 50,
          timezone: 'Asia/Makassar',
        },
      }),
    );
    const locationB = await asTenant(TENANT_B, () =>
      prisma.workLocation.create({
        data: {
          tenantId: TENANT_B,
          name: 'Tenant B Office',
          latitude: -6.2,
          longitude: 106.8,
          gpsRadiusM: 100,
          gpsAccuracyThresholdM: 50,
          timezone: 'Asia/Jakarta',
        },
      }),
    );
    ids.locationA = locationA.id;
    ids.locationM = locationM.id;
    ids.locationB = locationB.id;

    const joinDate = new Date('2026-01-01');
    const employeeA = await asTenant(TENANT_A, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'ATT-A',
          fullName: 'Attendance A',
          joinDate,
          workLocationId: ids.locationA,
        },
      }),
    );
    const employeeM = await asTenant(TENANT_A, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'ATT-M',
          fullName: 'Attendance M',
          joinDate,
          workLocationId: ids.locationM,
        },
      }),
    );
    const employeeLate = await asTenant(TENANT_A, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'ATT-L',
          fullName: 'Attendance Late',
          joinDate,
          workLocationId: ids.locationA,
        },
      }),
    );
    const employeeNotLate = await asTenant(TENANT_A, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_A,
          employeeNo: 'ATT-N',
          fullName: 'Attendance Not Late',
          joinDate,
          workLocationId: ids.locationA,
        },
      }),
    );
    const employeeB = await asTenant(TENANT_B, () =>
      prisma.employee.create({
        data: {
          tenantId: TENANT_B,
          employeeNo: 'ATT-B',
          fullName: 'Attendance B',
          joinDate,
          workLocationId: ids.locationB,
        },
      }),
    );
    ids.employeeA = employeeA.id;
    ids.employeeM = employeeM.id;
    ids.employeeLate = employeeLate.id;
    ids.employeeNotLate = employeeNotLate.id;
    ids.employeeB = employeeB.id;

    const passwordHash = await argon2Hash(PASSWORD, ARGON2_OPTIONS);
    const users = await prisma.user.createManyAndReturn({
      data: [
        { tenantId: TENANT_A, email: 'att-a@example.test', passwordHash, role: 'EMPLOYEE', employeeId: ids.employeeA },
        { tenantId: TENANT_A, email: 'att-m@example.test', passwordHash, role: 'EMPLOYEE', employeeId: ids.employeeM },
        { tenantId: TENANT_A, email: 'att-l@example.test', passwordHash, role: 'EMPLOYEE', employeeId: ids.employeeLate },
        { tenantId: TENANT_A, email: 'att-n@example.test', passwordHash, role: 'EMPLOYEE', employeeId: ids.employeeNotLate },
        { tenantId: TENANT_A, email: 'att-hr@example.test', passwordHash, role: 'HR_ADMIN' },
        { tenantId: TENANT_B, email: 'att-bhr@example.test', passwordHash, role: 'HR_ADMIN' },
      ],
    });
    ids.userA = users.find((user) => user.email === 'att-a@example.test')!.id;
    ids.userM = users.find((user) => user.email === 'att-m@example.test')!.id;
    ids.userLate = users.find((user) => user.email === 'att-l@example.test')!.id;
    ids.userNotLate = users.find((user) => user.email === 'att-n@example.test')!.id;
    ids.userHr = users.find((user) => user.email === 'att-hr@example.test')!.id;
    ids.userBhr = users.find((user) => user.email === 'att-bhr@example.test')!.id;
    ids.userB = users.find((user) => user.tenantId === TENANT_B)!.id;
  });

  afterAll(async () => {
    for (const table of ['attendance_events', 'attendance_days']) {
      await prisma.$executeRawUnsafe(
        `DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`,
        TENANT_IDS,
      );
    }
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM employees WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.$executeRawUnsafe(
      'DELETE FROM work_locations WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await app.close();
  });

  it('records a clock-in with a server timestamp and daily summary', async () => {
    const token = await loginAs('att-a@example.test');
    const before = Date.now();
    const response = await clock(token, 'clock-in', {
      latitude: -6.2,
      longitude: 106.8,
      accuracy_m: 20,
    }).expect(201);
    const after = Date.now();

    const occurredAt = new Date(response.body.occurred_at as string).getTime();
    expect(occurredAt).toBeGreaterThanOrEqual(before);
    expect(occurredAt).toBeLessThanOrEqual(after);

    const days = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findMany({ where: { employeeId: ids.employeeA } }),
    );
    expect(days).toHaveLength(1);
    expect(days[0]?.workDate.toISOString().slice(0, 10)).toBe(
      localDate(new Date(occurredAt), 'Asia/Jakarta'),
    );
    expect(days[0]?.firstClockInAt).not.toBeNull();
  });

  it('rejects out-of-radius and low-accuracy events without writing', async () => {
    const token = await loginAs('att-a@example.test');
    const out = await clock(token, 'clock-in', {
      latitude: -6.3,
      longitude: 106.8,
      accuracy_m: 20,
    }).expect(422);
    expect(out.body.code).toBe('ATT_OUT_OF_RADIUS');

    const low = await clock(token, 'clock-in', {
      latitude: -6.2,
      longitude: 106.8,
      accuracy_m: 500,
    }).expect(422);
    expect(low.body.code).toBe('ATT_LOW_ACCURACY');

    const count = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.count({ where: { employeeId: ids.employeeA } }),
    );
    expect(count).toBe(1);
  });

  it('rejects invalid coordinates and a missing idempotency key', async () => {
    const token = await loginAs('att-a@example.test');
    await clock(token, 'clock-in', { latitude: 91, longitude: 106.8, accuracy_m: 10 }).expect(400);

    await api()
      .post('/api/v1/attendance/clock-in')
      .set('Authorization', `Bearer ${token}`)
      .send({ latitude: -6.2, longitude: 106.8, accuracy_m: 10 })
      .expect(400);
  });

  it('replays an idempotent clock request without a second event', async () => {
    const token = await loginAs('att-m@example.test');
    const key = nextKey();
    const body = { latitude: -6.2, longitude: 106.8, accuracy_m: 20 };

    const first = await clock(token, 'clock-in', body, key).expect(201);
    const replay = await clock(token, 'clock-in', body, key).expect(201);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    expect(replay.body.id).toBe(first.body.id);

    const count = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.count({ where: { employeeId: ids.employeeM } }),
    );
    expect(count).toBe(1);

    const day = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { employeeId: ids.employeeM } }),
    );
    expect(day?.workDate.toISOString().slice(0, 10)).toBe(
      localDate(new Date(first.body.occurred_at as string), 'Asia/Makassar'),
    );
  });

  it('handles concurrent clock requests with the same key once', async () => {
    const token = await loginAs('att-n@example.test');
    const key = nextKey();
    const body = { latitude: -6.2, longitude: 106.8, accuracy_m: 20 };

    const responses = await Promise.all([
      clock(token, 'clock-in', body, key),
      clock(token, 'clock-in', body, key),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 201]);

    const count = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.count({ where: { employeeId: ids.employeeNotLate } }),
    );
    expect(count).toBe(1);
  });

  it('records clock-out and updates the last clock-out', async () => {
    const token = await loginAs('att-m@example.test');
    await clock(token, 'clock-out', { latitude: -6.2, longitude: 106.8, accuracy_m: 20 }).expect(201);

    const day = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { employeeId: ids.employeeM } }),
    );
    expect(day?.lastClockOutAt).not.toBeNull();
  });

  it('enforces tenant and employee ownership on history', async () => {
    const tokenA = await loginAs('att-a@example.test');
    const tokenHrA = await loginAs('att-hr@example.test');
    const tokenHrB = await loginAs('att-bhr@example.test', 'att-b-test');

    await api()
      .get(`/api/v1/attendance/events?employee_id=${ids.employeeB}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);

    const tenantB = await api()
      .get('/api/v1/attendance/events')
      .set('Authorization', `Bearer ${tokenHrB}`)
      .expect(200);
    expect(tenantB.body.data).toHaveLength(0);

    const tenantA = await api()
      .get('/api/v1/attendance/events')
      .set('Authorization', `Bearer ${tokenHrA}`)
      .expect(200);
    expect(tenantA.body.data.length).toBeGreaterThan(0);
  });

  it('applies work-location schedule overrides and falls back to tenant defaults', async () => {
    const tokenLate = await loginAs('att-l@example.test');
    await prisma.tenant.update({
      where: { id: TENANT_A },
      data: {
        defaultWorkStartTime: new Date('1970-01-01T23:59:00Z'),
        defaultLateGraceMinutes: 15,
      },
    });
    // Location override wins over the tenant default.
    await asTenant(TENANT_A, () =>
      prisma.workLocation.update({
        where: { id: ids.locationA },
        data: {
          workStartTime: new Date('1970-01-01T00:00:00Z'),
          lateGraceMinutes: 0,
        },
      }),
    );
    await clock(tokenLate, 'clock-in', {
      latitude: -6.2,
      longitude: 106.8,
      accuracy_m: 20,
    }).expect(201);
    const lateDay = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { employeeId: ids.employeeLate } }),
    );
    expect(lateDay?.isLate).toBe(true);

    // Clearing the override falls back to the tenant default (not late).
    const tokenNotLate = await loginAs('att-n@example.test');
    await asTenant(TENANT_A, async () => {
      await prisma.attendanceDay.deleteMany({ where: { employeeId: ids.employeeNotLate } });
      await prisma.workLocation.update({
        where: { id: ids.locationA },
        data: { workStartTime: null, lateGraceMinutes: null },
      });
    });
    await clock(tokenNotLate, 'clock-in', {
      latitude: -6.2,
      longitude: 106.8,
      accuracy_m: 20,
    }).expect(201);
    const notLateDay = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { employeeId: ids.employeeNotLate } }),
    );
    expect(notLateDay?.isLate).toBe(false);
  });

  it('purges precise location after retention while preserving the event', async () => {
    const retention = app.get(AttendanceRetentionService);
    const oldEvent = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.create({
        data: {
          tenantId: TENANT_A,
          employeeId: ids.employeeA,
          type: 'IN',
          occurredAt: new Date(Date.now() - 100 * 86_400_000),
          latitude: -6.2,
          longitude: 106.8,
          accuracyM: 10,
          workLocationId: ids.locationA,
          idempotencyKey: nextKey(),
        },
      }),
    );

    const dayBefore = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { employeeId: ids.employeeA } }),
    );
    const recentEvent = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.create({
        data: {
          tenantId: TENANT_A,
          employeeId: ids.employeeA,
          type: 'OUT',
          occurredAt: new Date(),
          latitude: -6.21,
          longitude: 106.81,
          accuracyM: 12,
          workLocationId: ids.locationA,
          idempotencyKey: nextKey(),
        },
      }),
    );

    const removed = await retention.purgeLocationData(90);
    expect(removed).toBeGreaterThanOrEqual(1);
    // Idempotent: a second run removes nothing new.
    expect(await retention.purgeLocationData(90)).toBe(0);

    const row = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.findFirst({ where: { id: oldEvent.id } }),
    );
    expect(row).not.toBeNull();
    expect(row?.latitude).toBeNull();
    expect(row?.longitude).toBeNull();
    expect(row?.accuracyM).toBeNull();

    const recent = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.findFirst({ where: { id: recentEvent.id } }),
    );
    expect(recent?.latitude).not.toBeNull();
    expect(recent?.longitude).not.toBeNull();
    expect(recent?.accuracyM).not.toBeNull();

    // Daily projections survive the location purge unchanged.
    const dayAfter = await asTenant(TENANT_A, () =>
      prisma.attendanceDay.findFirst({ where: { id: dayBefore!.id } }),
    );
    expect(dayAfter).not.toBeNull();
    const expectedDay = dayBefore!;
    expect(dayAfter).toMatchObject({
      id: expectedDay.id,
      workDate: expectedDay.workDate,
      firstClockInAt: expectedDay.firstClockInAt,
      lastClockOutAt: expectedDay.lastClockOutAt,
      isLate: expectedDay.isLate,
      lateMinutes: expectedDay.lateMinutes,
    });
  });

  it('lets an employee read only their assigned work location', async () => {
    const token = await loginAs('att-a@example.test');
    await api()
      .get(`/api/v1/work-locations/${ids.locationA}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await api()
      .get(`/api/v1/work-locations/${ids.locationM}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('does not expose update or delete routes for attendance events', async () => {
    const token = await loginAs('att-a@example.test');
    const event = await asTenant(TENANT_A, () =>
      prisma.attendanceEvent.findFirst({ where: { employeeId: ids.employeeA } }),
    );
    await api()
      .patch(`/api/v1/attendance/events/${event!.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    await api()
      .delete(`/api/v1/attendance/events/${event!.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('projects the correct employee identity only on opted-in, authorized tenant pages', async () => {
    const day = '2025-01-02';
    for (const [tenantId, employeeId, hour] of [
      [TENANT_A, ids.employeeA, '01'],
      [TENANT_A, ids.employeeM, '02'],
      [TENANT_B, ids.employeeB, '03'],
    ] as const) {
      const occurredAt = new Date(`${day}T${hour}:00:00Z`);
      await asTenant(tenantId, () => prisma.attendanceEvent.create({
        data: { tenantId, employeeId, type: 'IN', occurredAt, idempotencyKey: 'identity-projection' },
      }));
      await asTenant(tenantId, () => prisma.attendanceDay.create({
        data: { tenantId, employeeId, workDate: new Date(day), firstClockInAt: occurredAt },
      }));
    }

    const [hr, employee, foreignHr] = await Promise.all([
      loginAs('att-hr@example.test'),
      loginAs('att-a@example.test'),
      loginAs('att-bhr@example.test', 'att-b-test'),
    ]);
    for (const endpoint of ['events', 'days']) {
      const path = `/api/v1/attendance/${endpoint}?from=${day}&to=${day}`;
      const getPage = (auth: string, suffix = '') => api()
        .get(path + suffix)
        .set('Authorization', `Bearer ${auth}`)
        .expect(200);

      const plain = await getPage(hr);
      const projected = await getPage(hr, '&include_employee=true');
      expect(projected.body.data).toHaveLength(2);
      expect(projected.body.data).toEqual(expect.arrayContaining([
        expect.objectContaining({
          employee_id: ids.employeeA,
          employee: { full_name: 'Attendance A', employee_no: 'ATT-A' },
        }),
        expect.objectContaining({
          employee_id: ids.employeeM,
          employee: { full_name: 'Attendance M', employee_no: 'ATT-M' },
        }),
      ]));
      const withoutIdentity = projected.body.data.map(
        ({ employee: _employee, ...row }: { employee: unknown }) => row,
      );
      expect(plain.body).toEqual({ data: withoutIdentity, pagination: projected.body.pagination });

      const first = await getPage(hr, '&include_employee=true&limit=1');
      expect(first.body.data).toEqual(projected.body.data.slice(0, 1));
      expect(first.body.pagination.has_more).toBe(true);
      expect(first.body.pagination.next_cursor).toEqual(expect.any(String));
      const next = await getPage(hr, `&include_employee=true&limit=1&cursor=${encodeURIComponent(first.body.pagination.next_cursor)}`);
      expect(next.body.data).toEqual(projected.body.data.slice(1));
      expect(next.body.pagination.has_more).toBe(false);

      const own = await getPage(employee, '&include_employee=true');
      expect(own.body.data).toHaveLength(1);
      expect(own.body.data[0].employee_id).toBe(ids.employeeA);
      expect(own.body.data[0]).not.toHaveProperty('employee');
      const foreign = await getPage(foreignHr, '&include_employee=true');
      expect(foreign.body.data).toHaveLength(1);
      expect(foreign.body.data[0]).toMatchObject({
        employee_id: ids.employeeB,
        employee: { full_name: 'Attendance B', employee_no: 'ATT-B' },
      });
    }
  });
});
