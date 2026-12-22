import { NestFactory } from '@nestjs/core';

import { AppModule } from '../app.module';
import { AttendanceRetentionService } from '../modules/att/att.retention';

/**
 * SYSTEM retention entrypoint (D-023 / AC-ATT-015).
 *
 * Purges precise GPS fields after the configured retention window while keeping
 * attendance events and daily summaries. Idempotent; audits counts only.
 * Run from the repository root with the environment loaded:
 *   apps/api/node_modules/.bin/ts-node apps/api/src/scripts/purge-attendance-location.ts
 */
async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const removed = await app.get(AttendanceRetentionService).purgeLocationData();
    // Counts only: never log coordinates or employee identity.
    process.stdout.write(`${JSON.stringify({ event: 'attendance.location_purge', removed })}\n`);
  } finally {
    await app.close();
  }
}

void main();
