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

const TENANT_A = 'a7a7a7a7-a7a7-a7a7-a7a7-a7a7a7a7a7a7';
const TENANT_B = 'b8b8b8b8-b8b8-b8b8-b8b8-b8b8b8b8b8b8';
const TENANT_IDS = [TENANT_A, TENANT_B];
const PASSWORD = 'CorrectHorseBatteryStaple!';

describe('Work-location management (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantContext: TenantContext;
  let tenantBDepartmentId: string;

  const api = () => {
    const agent = request(app.getHttpServer());
    const withTransport = <T extends { set(field: string, value: string): T }>(test: T): T =>
      test.set('X-Auth-Transport', 'api');
    return {
      get: (path: string) => withTransport(agent.get(path)),
      post: (path: string) => withTransport(agent.post(path)),
      patch: (path: string) => withTransport(agent.patch(path)),
    };
  };
  const loginAs = async (email: string, companyCode = 'org-a-test'): Promise<string> => {
    const response = await api()
      .post('/api/v1/auth/login')
      .send({ company_code: companyCode, email, password: PASSWORD })
      .expect(200);
    return response.body.access_token as string;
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

    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM work_locations WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });

    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A, name: 'Org A', companyCode: 'org-a-test' },
        { id: TENANT_B, name: 'Org B', companyCode: 'org-b-test' },
      ],
    });
    const bLocation = await tenantContext.runAsync({ tenantId: TENANT_B }, () =>
      prisma.workLocation.create({
        data: {
          tenantId: TENANT_B,
          name: 'B Office',
          latitude: 1,
          longitude: 2,
          gpsRadiusM: 100,
          timezone: 'Asia/Jakarta',
        },
      }),
    );
    tenantBDepartmentId = bLocation.id;

    const passwordHash = await argon2Hash(PASSWORD, ARGON2_OPTIONS);
    await prisma.user.createMany({
      data: [
        { tenantId: TENANT_A, email: 'org-admin@example.test', passwordHash, role: 'COMPANY_ADMIN' },
        { tenantId: TENANT_A, email: 'org-hr@example.test', passwordHash, role: 'HR_ADMIN' },
        { tenantId: TENANT_B, email: 'org-badmin@example.test', passwordHash, role: 'COMPANY_ADMIN' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.$executeRawUnsafe(
      'DELETE FROM work_locations WHERE tenant_id = ANY($1::uuid[])',
      TENANT_IDS,
    );
    await prisma.authAttemptEvent.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.authAttempt.deleteMany({ where: { tenantId: { in: TENANT_IDS } } });
    await prisma.tenant.deleteMany({ where: { id: { in: TENANT_IDS } } });
    await app.close();
  });

  it('creates, lists, reads, and updates work locations with split permissions', async () => {
    const adminToken = await loginAs('org-admin@example.test');
    const hrToken = await loginAs('org-hr@example.test');

    const created = await api()
      .post('/api/v1/work-locations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'HQ Jakarta', latitude: -6.2, longitude: 106.8, timezone: 'Asia/Jakarta' })
      .expect(201);
    const id = created.body.id as string;
    expect(created.body.gps_radius_m).toBe(100);
    expect(created.body.working_days).toEqual([]);

    const listed = await api()
      .get('/api/v1/work-locations')
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(200);
    expect(listed.body.data.some((row: { id: string }) => row.id === id)).toBe(true);

    const crossTenant = await api()
      .get(`/api/v1/work-locations/${tenantBDepartmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    expect(crossTenant.body.code).toBe('NOT_FOUND');

    await api()
      .patch(`/api/v1/work-locations/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ gps_radius_m: 200 })
      .expect(400);

    const policy = await api()
      .patch(`/api/v1/work-locations/${id}/attendance-policy`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        gps_radius_m: 150,
        work_start_time: '07:30',
        late_grace_minutes: 5,
      })
      .expect(200);
    expect(policy.body.gps_radius_m).toBe(150);
    expect(policy.body.work_start_time).toBe('07:30');
    expect(policy.body.late_grace_minutes).toBe(5);

    await api()
      .patch(`/api/v1/work-locations/${id}/attendance-policy`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ gps_radius_m: 120 })
      .expect(403);

    const identity = await api()
      .patch(`/api/v1/work-locations/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'HQ Jakarta Updated', is_active: false })
      .expect(200);
    expect(identity.body.name).toBe('HQ Jakarta Updated');
    expect(identity.body.is_active).toBe(false);
  });

  it('reads and updates company settings with Company Admin permission', async () => {
    const adminToken = await loginAs('org-admin@example.test');
    const hrToken = await loginAs('org-hr@example.test');

    const settings = await api()
      .get('/api/v1/company-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(settings.body.company_code).toBe('org-a-test');

    const updated = await api()
      .patch('/api/v1/company-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ default_late_grace_minutes: 20, default_timezone: 'Asia/Makassar' })
      .expect(200);
    expect(updated.body.default_late_grace_minutes).toBe(20);
    expect(updated.body.default_timezone).toBe('Asia/Makassar');

    await api()
      .get('/api/v1/company-settings')
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(403);
  });
});
