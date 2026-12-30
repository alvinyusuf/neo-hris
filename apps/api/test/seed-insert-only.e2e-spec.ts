import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { assertSafeSeedTarget } from '../src/scripts/seed-guard';

it('inserts the demo fixture once without deleting or changing existing records on retry', async () => {
  const databaseUrl = process.env.DATABASE_URL;
  const target = assertSafeSeedTarget({
    databaseUrl,
    allowSeed: 'true',
    nodeEnv: process.env.NODE_ENV,
  });
  expect(target.databaseName).toBe('neo_hris_test');

  // An isolated schema avoids depending on the state or order of other suites.
  const scopedUrl = new URL(databaseUrl!);
  const schema = `qa_seed_${randomUUID().replaceAll('-', '')}`;
  scopedUrl.searchParams.set('schema', schema);
  const env = {
    ...process.env,
    DATABASE_URL: scopedUrl.toString(),
    ALLOW_DEMO_SEED: 'true',
    NODE_ENV: 'test',
  };
  const cwd = path.resolve(__dirname, '..');
  const prisma = new PrismaClient({ datasourceUrl: scopedUrl.toString() });
  const seed = () => spawnSync(process.execPath, [
    '-r', require.resolve('ts-node/register'),
    path.join(cwd, 'src/scripts/seed-demo-fixture.ts'), '--insert-only',
  ], { cwd, env, encoding: 'utf8', timeout: 30_000 });

  const snapshot = async () => {
    const tables = await Promise.all([
      prisma.tenant.findMany({ orderBy: { id: 'asc' } }),
      prisma.workLocation.findMany({ orderBy: { id: 'asc' } }),
      prisma.employee.findMany({ orderBy: { id: 'asc' } }),
      prisma.user.findMany({ orderBy: { id: 'asc' } }),
      prisma.leaveType.findMany({ orderBy: { id: 'asc' } }),
      prisma.leaveBalance.findMany({ orderBy: { id: 'asc' } }),
    ]);
    return {
      counts: tables.map((rows) => rows.length),
      digest: createHash('sha256').update(JSON.stringify(tables)).digest('hex'),
    };
  };

  try {
    expect(await prisma.$queryRaw`SELECT current_database() AS name`).toEqual([
      { name: 'neo_hris_test' },
    ]);
    const migration = spawnSync(process.execPath, [
      require.resolve('prisma/build/index.js'), 'migrate', 'deploy', '--schema', 'prisma/schema.prisma',
    ], { cwd, env, encoding: 'utf8', timeout: 40_000 });
    expect(migration.error).toBeUndefined();
    expect(migration.status).toBe(0);
    expect(await prisma.$queryRaw`SELECT current_schema() AS name`).toEqual([{ name: schema }]);
    expect(await prisma.tenant.count()).toBe(0);

    // Statement triggers fail even when a forbidden operation matches zero rows.
    await prisma.$executeRaw`CREATE FUNCTION reject_fixture_removal() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Fixture removal is forbidden'; END; $$`;
    await prisma.$executeRaw`DO $$
      DECLARE table_name text;
      BEGIN
        FOR table_name IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
          EXECUTE format(
            'CREATE TRIGGER reject_fixture_removal BEFORE DELETE OR TRUNCATE ON %I.%I
             FOR EACH STATEMENT EXECUTE FUNCTION reject_fixture_removal()',
            current_schema(), table_name
          );
        END LOOP;
      END; $$`;

    const first = seed();
    expect(first.error).toBeUndefined();
    expect(first.status).toBe(0);
    expect(first.stdout).toContain('demo fixture ready in neo_hris_test');
    const before = await snapshot();
    expect(before.counts).toEqual([1, 1, 2, 4, 1, 1]);

    const second = seed();
    expect(second.error).toBeUndefined();
    expect(second.status).toBe(1);
    expect(second.stderr).toContain('expected an empty neo_hris_test database');
    expect(await snapshot()).toEqual(before);
  } finally {
    await prisma.$disconnect();
  }
}, 120_000);
