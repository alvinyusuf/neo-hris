import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export default function globalSetup(): void {
  // Load the repository-root .env so the seed and API share the local config.
  const envPath = '../../.env';
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
  execSync('pnpm --filter @neo-hris/api seed:demo', {
    stdio: 'inherit',
    env: { ...process.env, ALLOW_DEMO_SEED: 'true' },
  });
}
