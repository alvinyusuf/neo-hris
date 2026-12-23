/**
 * Safety guard for the destructive local demo seed (F-06).
 * Never allow the seed to run against a shared, production, or unlabelled DB.
 */
export interface SeedTargetInput {
  databaseUrl?: string;
  allowSeed?: string;
  nodeEnv?: string;
}

export interface SeedTarget {
  databaseName: string;
  host: string;
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];
const DESIGNATED_DATABASES = /^neo_hris_(test|e2e)$/;

export function assertSafeSeedTarget(input: SeedTargetInput): SeedTarget {
  if ((input.nodeEnv ?? '').toLowerCase() === 'production') {
    throw new Error('Refusing to seed: NODE_ENV=production.');
  }
  if (input.allowSeed !== 'true') {
    throw new Error('Refusing to seed: ALLOW_DEMO_SEED=true is required (explicit operator authorization).');
  }

  let url: URL;
  try {
    url = new URL(input.databaseUrl ?? '');
  } catch {
    throw new Error('Refusing to seed: DATABASE_URL is not a valid URL.');
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('Refusing to seed: DATABASE_URL must be a postgres URL.');
  }
  if (!LOCAL_HOSTS.includes(url.hostname.toLowerCase())) {
    throw new Error(`Refusing to seed: database host "${url.hostname}" is not local.`);
  }

  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!DESIGNATED_DATABASES.test(databaseName)) {
    throw new Error(
      'Refusing to seed: DATABASE_URL must name an explicitly designated disposable database (neo_hris_test or neo_hris_e2e).',
    );
  }

  return { databaseName, host: url.hostname };
}
