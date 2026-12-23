import { assertSafeSeedTarget } from '../src/scripts/seed-guard';

describe('demo seed safety guard (F-06)', () => {
  const local = 'postgresql://neo:neo@localhost:5432/neo_hris_e2e?schema=public';

  it('accepts only an authorized, local, explicitly designated disposable database', () => {
    expect(assertSafeSeedTarget({
      databaseUrl: local,
      allowSeed: 'true',
      nodeEnv: 'development',
    })).toEqual({ databaseName: 'neo_hris_e2e', host: 'localhost' });

    expect(assertSafeSeedTarget({
      databaseUrl: 'postgresql://neo:neo@127.0.0.1:5432/neo_hris_test',
      allowSeed: 'true',
    }).databaseName).toBe('neo_hris_test');
  });

  it('rejects production and missing operator authorization', () => {
    expect(() => assertSafeSeedTarget({
      databaseUrl: local,
      allowSeed: 'true',
      nodeEnv: 'production',
    })).toThrow(/production/);

    expect(() => assertSafeSeedTarget({ databaseUrl: local })).toThrow(/ALLOW_DEMO_SEED/);
    expect(() => assertSafeSeedTarget({ databaseUrl: local, allowSeed: 'false' })).toThrow(
      /ALLOW_DEMO_SEED/,
    );
  });

  it('rejects malformed and non-postgres URLs', () => {
    expect(() => assertSafeSeedTarget({ databaseUrl: 'not-a-url', allowSeed: 'true' })).toThrow(
      /valid URL/,
    );
    expect(() =>
      assertSafeSeedTarget({ databaseUrl: 'mysql://localhost/neo_hris_e2e', allowSeed: 'true' }),
    ).toThrow(/postgres/);
  });

  it('rejects non-local hosts', () => {
    expect(() =>
      assertSafeSeedTarget({
        databaseUrl: 'postgresql://neo:neo@db.example.com:5432/neo_hris_e2e',
        allowSeed: 'true',
      }),
    ).toThrow(/not local/);
  });

  it('rejects the development database and unlabelled names', () => {
    for (const name of ['neo_hris', 'postgres', 'neo_hris_prod', 'neo_hris_test_extra']) {
      expect(() =>
        assertSafeSeedTarget({
          databaseUrl: `postgresql://neo:neo@localhost:5432/${name}`,
          allowSeed: 'true',
        }),
      ).toThrow(/designated disposable/);
    }
  });
});
