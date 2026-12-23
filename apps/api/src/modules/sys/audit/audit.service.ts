import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface AuditEvent {
  tenantId: string | null;
  actorUserId?: string | null;
  actorType?: 'USER' | 'SYSTEM';
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  requestId?: string | null;
  ipHash?: string | null;
  userAgent?: string | null;
}

type AuditClient = Pick<Prisma.TransactionClient, 'auditLog'>;

const SENSITIVE_KEY =
  /(password|token|secret|hash|authorization|cookie|email|phone|address|birth|latitude|longitude|gps|raw_ip)/i;

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 5) {
    return '[TRUNCATED]';
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitize(entry, depth + 1));
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY.test(key) ? '[REDACTED]' : sanitize(entry, depth + 1);
    }
    return result;
  }
  if (typeof value === 'string' && value.length > 500) {
    return `${value.slice(0, 500)}…`;
  }
  return value;
}

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) {
    return undefined;
  }
  return sanitize(value) as Prisma.InputJsonValue;
}

/**
 * SYS-004 append-only audit service (AUD-P-01…04). Redacts sensitive keys and
 * participates in the caller's transaction when a transaction client is passed.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(client: AuditClient, event: AuditEvent): Promise<void> {
    await client.auditLog.create({
      data: {
        tenantId: event.tenantId,
        actorUserId: event.actorUserId ?? null,
        actorType: event.actorType ?? 'USER',
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        before: toJson(event.before),
        after: toJson(event.after),
        metadata: toJson(event.metadata),
        requestId: event.requestId ?? null,
        ipHash: event.ipHash ?? null,
        userAgent: event.userAgent ?? null,
      },
    });
  }

  /** Idempotent retention purge; the caller must run it with a SYSTEM actor. */
  async purge(retentionDays = 365): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
    const result = await this.prisma.auditLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    return result.count;
  }
}
