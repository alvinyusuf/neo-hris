import { Injectable } from '@nestjs/common';
import { AuthAttempt, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { authErrors } from './auth.errors';
import { IdentityKeyService } from './identity-key.service';

const MAX_EVALUATED_ATTEMPTS = 5;
const MAX_COUNTED_ATTEMPTS = 10;
const LOCKOUT_MS = 15 * 60 * 1000;
const ATTEMPT_LEASE_MS = 30 * 1000;

export interface AttemptContext {
  attemptId: string;
  attemptRowId: string;
  identityHash: string;
  tenantId: string | null;
}

type AttemptOutcome =
  | { kind: 'ok'; context: AttemptContext }
  | { kind: 'limited'; retryAfter: number }
  | { kind: 'duplicate' };

/**
 * Durable account-wide attempt gate (D-051, D-053). Replaces the provisional
 * in-memory gate; there is no in-memory fallback. If PostgreSQL is unavailable
 * the request fails closed.
 *
 * The identity hash is versioned: every configured key version is tried on
 * lookup, so rotating the active key never creates a second brute-force budget.
 */
@Injectable()
export class AuthAttemptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identityKeys: IdentityKeyService,
  ) {}

  async begin(identity: string, tenantId: string | null): Promise<AttemptContext> {
    const attemptId = randomUUID();
    const outcome = await this.prisma.$transaction<AttemptOutcome>(async (tx) => {
      const attempt = await this.resolveAttemptRow(tx, identity, tenantId);
      const now = new Date();
      await tx.authAttemptEvent.create({
        data: { attemptId, tenantId, identityHash: attempt.identityHash, outcome: 'ADMITTED' },
      });

      if (attempt.lockedUntil && attempt.lockedUntil > now) {
        await this.finalize(tx, attemptId, 'LOCKED');
        return {
          kind: 'limited',
          retryAfter: Math.ceil((attempt.lockedUntil.getTime() - now.getTime()) / 1000),
        };
      }

      let failureCount = attempt.failureCount;
      let lockedUntil = attempt.lockedUntil;
      if (lockedUntil && lockedUntil <= now) {
        failureCount = 0;
        lockedUntil = null;
        await tx.authAttempt.update({
          where: { id: attempt.id },
          data: { failureCount: 0, lockedUntil: null, windowStartedAt: now },
        });
      }

      if (
        attempt.activeAttemptId &&
        attempt.activeAttemptExpiresAt &&
        attempt.activeAttemptExpiresAt > now
      ) {
        await this.finalize(tx, attemptId, 'DUPLICATE');
        return { kind: 'duplicate' };
      }

      if (failureCount >= MAX_EVALUATED_ATTEMPTS) {
        const next = failureCount + 1;
        const nextLock = next >= MAX_COUNTED_ATTEMPTS ? new Date(now.getTime() + LOCKOUT_MS) : null;
        await tx.authAttempt.update({
          where: { id: attempt.id },
          data: { failureCount: next, lockedUntil: nextLock },
        });
        await this.finalize(tx, attemptId, 'RATE_LIMITED');
        return {
          kind: 'limited',
          retryAfter: nextLock ? Math.ceil(LOCKOUT_MS / 1000) : 60,
        };
      }

      await tx.authAttempt.update({
        where: { id: attempt.id },
        data: {
          tenantId: tenantId ?? attempt.tenantId,
          activeAttemptId: attemptId,
          activeAttemptExpiresAt: new Date(now.getTime() + ATTEMPT_LEASE_MS),
        },
      });
      return {
        kind: 'ok',
        context: {
          attemptId,
          attemptRowId: attempt.id,
          identityHash: attempt.identityHash,
          tenantId: tenantId ?? attempt.tenantId,
        },
      };
    });

    if (outcome.kind === 'limited') {
      throw authErrors.rateLimited(outcome.retryAfter);
    }
    if (outcome.kind === 'duplicate') {
      throw authErrors.attemptInProgress();
    }
    return outcome.context;
  }

  async recordFailure(context: AttemptContext): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const attempt = await this.lockAttempt(tx, context.attemptRowId);
      if (!attempt) {
        return;
      }
      const now = new Date();
      const next = attempt.failureCount + 1;
      const lockedUntil =
        next >= MAX_COUNTED_ATTEMPTS ? new Date(now.getTime() + LOCKOUT_MS) : attempt.lockedUntil;
      await tx.authAttempt.update({
        where: { id: attempt.id },
        data: {
          failureCount: next,
          lockedUntil,
          activeAttemptId: null,
          activeAttemptExpiresAt: null,
        },
      });
      await this.finalize(
        tx,
        context.attemptId,
        lockedUntil && lockedUntil > now ? 'LOCKED' : 'INVALID_CREDENTIALS',
      );
    });
  }

  async recordSuccess(context: AttemptContext): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const attempt = await this.lockAttempt(tx, context.attemptRowId);
      if (!attempt) {
        return;
      }
      await tx.authAttempt.update({
        where: { id: attempt.id },
        data: {
          failureCount: 0,
          lockedUntil: null,
          windowStartedAt: new Date(),
          activeAttemptId: null,
          activeAttemptExpiresAt: null,
        },
      });
      await this.finalize(tx, context.attemptId, 'SUCCESS');
    });
  }

  /** Retention cleanup for the ledger and idle attempt rows. */
  async cleanup(retentionDays = 30): Promise<{ attempts: number; events: number }> {
    const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
    const events = await this.prisma.authAttemptEvent.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    const attempts = await this.prisma.authAttempt.deleteMany({
      where: {
        updatedAt: { lt: cutoff },
        lockedUntil: null,
        activeAttemptId: null,
      },
    });
    return { attempts: attempts.count, events: events.count };
  }

  private async resolveAttemptRow(
    tx: Prisma.TransactionClient,
    identity: string,
    tenantId: string | null,
  ): Promise<AuthAttempt> {
    const candidates = this.identityKeys.candidates(identity);
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "auth_attempts"
       WHERE "identity_hash" IN (${Prisma.join(candidates.map((candidate) => candidate.hash))})
       ORDER BY "updated_at" DESC
       FOR UPDATE`;

    if (locked.length === 0) {
      const active = this.identityKeys.active(identity);
      try {
        return await tx.authAttempt.create({
          data: {
            tenantId,
            identityHash: active.hash,
            identityKeyVersion: active.version,
          },
        });
      } catch (error) {
        const existing = await tx.authAttempt.findFirst({
          where: { identityHash: { in: candidates.map((candidate) => candidate.hash) } },
        });
        if (existing) {
          return existing;
        }
        throw error;
      }
    }

    return tx.authAttempt.findUniqueOrThrow({ where: { id: locked[0]!.id } });
  }

  private async lockAttempt(
    tx: Prisma.TransactionClient,
    attemptRowId: string,
  ): Promise<AuthAttempt | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "auth_attempts" WHERE "id" = ${attemptRowId}::uuid FOR UPDATE`;
    if (rows.length === 0) {
      return null;
    }
    return tx.authAttempt.findUnique({ where: { id: attemptRowId } });
  }

  private finalize(
    tx: Prisma.TransactionClient,
    attemptId: string,
    outcome: string,
  ): Promise<{ count: number }> {
    return tx.authAttemptEvent.updateMany({
      where: { attemptId, outcome: 'ADMITTED' },
      data: { outcome, finalizedAt: new Date() },
    });
  }
}
