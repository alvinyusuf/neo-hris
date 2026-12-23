import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../sys/audit/audit.service';

const ONE_DAY_MS = 86_400_000;

/**
 * D-023 / AC-ATT-015: purges precise GPS data after the configured retention
 * period while preserving the attendance event and daily business facts.
 *
 * This is a SYSTEM-level job: it intentionally bypasses the tenant extension
 * with raw SQL and never exposes coordinates in audit metadata.
 */
@Injectable()
export class AttendanceRetentionService {
  private lastPurge = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async purgeLocationData(
    retentionDays = Number(process.env.LOCATION_RETENTION_DAYS ?? 90),
  ): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * ONE_DAY_MS);
    const removed = await this.prisma.$executeRaw`
      UPDATE "attendance_events"
         SET "latitude" = NULL, "longitude" = NULL, "accuracy_m" = NULL
       WHERE "occurred_at" < ${cutoff}
         AND ("latitude" IS NOT NULL OR "longitude" IS NOT NULL OR "accuracy_m" IS NOT NULL)`;

    if (removed > 0) {
      await this.audit.record(this.prisma, {
        tenantId: null,
        actorType: 'SYSTEM',
        action: 'system.attendance.location_purge',
        entityType: 'attendance_event',
        metadata: { count: removed },
      });
    }
    return removed;
  }

  /** Opportunistic trigger; an external scheduler may call purgeLocationData. */
  async maybePurge(): Promise<void> {
    if (Date.now() - this.lastPurge < ONE_DAY_MS) {
      return;
    }
    this.lastPurge = Date.now();
    await this.purgeLocationData();
  }
}
