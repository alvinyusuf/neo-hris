import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export default function globalSetup(): void {
  const envPath = '../../.env';
  // Do not override an explicitly supplied DATABASE_URL/limits.
  if (!process.env.DATABASE_URL && existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }

  // F-06: never authorize destructive reseeding automatically. The operator must
  // explicitly opt in and point DATABASE_URL at a designated disposable DB.
  if (process.env.E2E_SEED !== '1') {
    process.stderr.write(
      'globalSetup: E2E_SEED!=1, skipping demo seed. Tests expect an already prepared disposable E2E database.\n',
    );
    return;
  }

  execSync('pnpm --filter @neo-hris/api seed:demo', {
    stdio: 'inherit',
    env: process.env,
  });
}
