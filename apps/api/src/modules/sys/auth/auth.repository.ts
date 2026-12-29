import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Employee, Prisma, Session, Tenant, User } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { REFRESH_GRACE_SECONDS, REFRESH_TOKEN_TTL_DAYS } from './auth.constants';
import {
  hashMatchesCredential,
  hashRefreshCredential,
  RefreshSuccessorKeyService,
} from './refresh-successor-key.service';

type FamilyIdentity = Pick<Session, 'familyId' | 'tenantId' | 'userId'>;
type RefreshLookup = FamilyIdentity & Pick<Session, 'id' | 'refreshTokenHash'>;
type RefreshUser = Pick<User, 'id' | 'tenantId' | 'role' | 'mustChangePassword'>;
type RefreshResult =
  | { outcome: 'issued'; accessToken: string; refreshToken: string; refreshExpiresAt: Date }
  | { outcome: 'revoked' | 'reused' | 'unavailable' };
type IssueAccessToken = (user: RefreshUser, familyId: string) => Promise<string>;

function outsideGrace(rotatedAt: Date, now: Date): boolean {
  return now.getTime() - rotatedAt.getTime() > REFRESH_GRACE_SECONDS * 1000;
}

@Injectable()
export class AuthRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly successorKeys: RefreshSuccessorKeyService,
  ) {}

  findTenantByCompanyCode(companyCode: string): Promise<Tenant | null> {
    return this.prisma.tenant.findUnique({ where: { companyCode } });
  }

  /**
   * Tenant-scoped lookup only. The functional unique index
   * `(tenant_id, lower(email))` from D-041 is not implemented yet, so the
   * comparison is case-insensitive at query level.
   */
  findUserByTenantAndEmail(tenantId: string, email: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { tenantId, email: { equals: email, mode: 'insensitive' } },
    });
  }

  createSession(data: Prisma.SessionUncheckedCreateInput): Promise<Session> {
    return this.prisma.session.create({ data });
  }

  /**
   * Login session creation plus the `auth.login.succeeded` audit in one
   * transaction (auth lifecycle audit rows are required; AUTH §9).
   */
  async createLoginSession(data: Prisma.SessionUncheckedCreateInput): Promise<Session> {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.session.create({ data });
      await this.audit.record(tx, {
        tenantId: data.tenantId,
        actorUserId: data.userId,
        actorType: 'USER',
        action: 'auth.login.succeeded',
        entityType: 'session',
        entityId: session.id,
        metadata: {
          userId: data.userId,
          tenantId: data.tenantId,
          sessionId: session.id,
        },
      });
      return session;
    });
  }

  findSessionByRefreshHash(refreshTokenHash: string): Promise<RefreshLookup | null> {
    return this.prisma.session.findUnique({
      where: { refreshTokenHash },
      select: { id: true, refreshTokenHash: true, familyId: true, tenantId: true, userId: true },
    });
  }

  findLiveSessionIdentity(familyId: string, now: Date) {
    return this.prisma.session.findFirst({
      where: {
        familyId,
        rotatedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
      select: {
        familyId: true,
        tenantId: true,
        userId: true,
        user: { select: { tenantId: true, role: true, status: true, mustChangePassword: true } },
        tenant: { select: { status: true } },
      },
    });
  }

  async revokeMismatchedFamily(family: FamilyIdentity): Promise<void> {
    const { familyId, tenantId, userId } = family;
    await this.prisma.$transaction(async (tx) => {
      if (!await this.lockOwner(tx, family)) return;
      if (await this.revokeFamilyRows(tx, family) > 0) {
        await this.audit.record(tx, {
          tenantId,
          actorType: 'SYSTEM',
          action: 'auth.session.revoked',
          entityType: 'session_family',
          entityId: familyId,
          metadata: { userId, reason: 'principal_mismatch' },
        });
      }
    });
  }

  findUserById(id: string): Promise<(User & { employee: Employee | null }) | null> {
    return this.prisma.user.findUnique({ where: { id }, include: { employee: true } });
  }

  /**
   * D-034: replaces the password hash and revokes every other family while
   * preserving the current authenticated family.
   *
   * D-052 (TC-AUTH-052 / AC-SYS-AUTH-18): the change and the revocations are
   * audited inside the same transaction, mirroring the admin-reset writer
   * (`auth.password.reset` in users.service.ts) with the contract action
   * `auth.password.changed` (AUTHENTICATION-ARCHITECTURE §9; ADR-004
   * AUTH-P-14). Per AUTH §4.5/§9: one `auth.session.revoked` per revoked
   * family with reason `password_changed`, plus the aggregate changed event
   * carrying the distinct `revokedFamilyCount`. Metadata carries counts and
   * reason codes only — never passwords, hashes, tokens, or cookies.
   */
  async changePassword(data: {
    tenantId: string;
    userId: string;
    passwordHash: string;
    currentFamilyId: string;
    forced: boolean;
  }): Promise<void> {
    const { tenantId, userId, passwordHash, currentFamilyId, forced } = data;
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      });
      // AUTH §4.5 bulk-revocation predicate: tenant-scoped, every other
      // still-live family of this user. Distinct family ids feed
      // revokedFamilyCount (a family has several rotated rows).
      const revokedFamilies = await tx.session.findMany({
        where: { tenantId, userId, familyId: { not: currentFamilyId }, revokedAt: null },
        select: { familyId: true },
        distinct: ['familyId'],
      });
      await tx.session.updateMany({
        where: { tenantId, userId, familyId: { not: currentFamilyId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      for (const { familyId } of revokedFamilies) {
        await this.audit.record(tx, {
          tenantId,
          actorUserId: userId,
          action: 'auth.session.revoked',
          entityType: 'session_family',
          entityId: familyId,
          metadata: { reason: 'password_changed' },
        });
      }
      await this.audit.record(tx, {
        tenantId,
        actorUserId: userId,
        action: 'auth.password.changed',
        entityType: 'user',
        entityId: userId,
        metadata: {
          forced,
          revokedFamilyCount: revokedFamilies.length,
          reason: 'password_changed',
        },
      });
    });
  }

  async rotateRefreshSession(
    lookup: RefreshLookup,
    predecessor: Buffer,
    issueAccessToken: IssueAccessToken,
  ): Promise<RefreshResult> {
    const family = { familyId: lookup.familyId, tenantId: lookup.tenantId, userId: lookup.userId };
    return this.prisma.$transaction(async (tx) => {
      // Refresh locks tenant → user → session. Family revocation and password
      // changes take the same user lock before touching any session rows.
      const tenants = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM tenants WHERE id = ${family.tenantId}::uuid FOR SHARE
      `;
      if (tenants.length === 0 || !await this.lockOwner(tx, family)) {
        return { outcome: 'revoked' };
      }

      const presented = await tx.session.findFirst({
        where: { ...family, id: lookup.id, refreshTokenHash: lookup.refreshTokenHash },
        include: {
          tenant: { select: { status: true } },
          user: { select: { id: true, tenantId: true, status: true, role: true, mustChangePassword: true } },
        },
      });
      if (!presented) return { outcome: 'revoked' };
      if (!hashMatchesCredential(presented.refreshTokenHash, predecessor.toString('base64url'))) {
        return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
      }

      const now = await this.refreshClock(tx);
      if (presented.revokedAt || presented.absoluteExpiresAt <= now) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.rotatedAt && outsideGrace(presented.rotatedAt, now)) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'reused' };
      }
      if (presented.rotatedAt && presented.rotatedAt > now) {
        return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
      }
      if (presented.user.status !== 'ACTIVE' || presented.tenant.status !== 'ACTIVE') {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.expiresAt <= now) return { outcome: 'revoked' };

      if (presented.rotatedAt) {
        return this.recoverRefreshSuccessor(
          tx, family, presented, presented.rotatedAt, predecessor, issueAccessToken, now,
        );
      }
      if (presented.replacedBySessionId || presented.expiresAt > presented.absoluteExpiresAt) {
        return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
      }
      const liveTips = await this.findFamilyTips(tx, family);
      if (liveTips.length !== 1 || liveTips[0]?.id !== presented.id) {
        return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
      }

      const successorId = randomUUID();
      const keyVersion = this.successorKeys.activeVersion;
      const refreshToken = this.successorKeys.derive(keyVersion, {
        ...family, predecessorId: presented.id, successorId,
      }, predecessor);
      if (!refreshToken) return { outcome: 'unavailable' };
      const accessToken = await issueAccessToken(presented.user, family.familyId);
      const rotationTime = await this.refreshClock(tx);
      if (presented.absoluteExpiresAt <= rotationTime) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.expiresAt <= rotationTime) return { outcome: 'revoked' };
      const updated = await tx.session.updateMany({
        where: {
          ...family,
          id: presented.id,
          rotatedAt: null,
          replacedBySessionId: null,
          revokedAt: null,
          absoluteExpiresAt: presented.absoluteExpiresAt,
          expiresAt: { gt: rotationTime },
        },
        data: { rotatedAt: rotationTime },
      });
      if (updated.count !== 1) return { outcome: 'revoked' };
      const refreshExpiresAt = new Date(Math.min(
        rotationTime.getTime() + REFRESH_TOKEN_TTL_DAYS * 86_400_000,
        presented.absoluteExpiresAt.getTime(),
      ));
      await tx.session.create({
        data: {
          ...family,
          id: successorId,
          refreshTokenHash: hashRefreshCredential(refreshToken),
          refreshDerivationKeyVersion: keyVersion,
          absoluteExpiresAt: presented.absoluteExpiresAt,
          expiresAt: refreshExpiresAt,
        },
      });
      await tx.session.update({
        where: { id: presented.id },
        data: { replacedBySessionId: successorId },
      });
      return { outcome: 'issued', accessToken, refreshToken, refreshExpiresAt };
    });
  }

  private async recoverRefreshSuccessor(
    tx: Prisma.TransactionClient,
    family: FamilyIdentity,
    presented: Session & { user: RefreshUser },
    rotatedAt: Date,
    predecessor: Buffer,
    issueAccessToken: IssueAccessToken,
    now: Date,
  ): Promise<RefreshResult> {
    if (!presented.replacedBySessionId || presented.replacedBySessionId === presented.id
        || presented.expiresAt > presented.absoluteExpiresAt) {
      return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
    }
    const successor = await tx.session.findFirst({
      where: { ...family, id: presented.replacedBySessionId },
    });
    if (!successor || successor.absoluteExpiresAt.getTime() !== presented.absoluteExpiresAt.getTime()
        || successor.expiresAt > successor.absoluteExpiresAt
        || Boolean(successor.rotatedAt) !== Boolean(successor.replacedBySessionId)
        || (successor.rotatedAt && (successor.rotatedAt < rotatedAt || successor.rotatedAt > now))
        || successor.replacedBySessionId === presented.id || successor.replacedBySessionId === successor.id) {
      return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
    }
    if (successor.revokedAt || successor.expiresAt <= now) return { outcome: 'revoked' };

    const liveTips = await this.findFamilyTips(tx, family);
    const tip = liveTips[0];
    if (liveTips.length > 1 || (tip && (
      tip.replacedBySessionId || tip.absoluteExpiresAt.getTime() !== presented.absoluteExpiresAt.getTime()
      || tip.expiresAt > tip.absoluteExpiresAt || (!successor.rotatedAt && tip.id !== successor.id)
    ))) {
      return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
    }
    if (!tip || tip.expiresAt <= now) return { outcome: 'revoked' };
    if (successor.rotatedAt && !await this.reachesRefreshTip(tx, successor, tip.id, now)) {
      return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
    }
    if (successor.refreshDerivationKeyVersion === null) {
      return this.rejectRefreshIntegrity(tx, family, 'legacy_successor');
    }
    const refreshToken = this.successorKeys.derive(successor.refreshDerivationKeyVersion, {
      ...family, predecessorId: presented.id, successorId: successor.id,
    }, predecessor);
    if (!refreshToken) return { outcome: 'unavailable' };
    if (!hashMatchesCredential(successor.refreshTokenHash, refreshToken)) {
      return this.rejectRefreshIntegrity(tx, family, 'refresh_integrity_mismatch');
    }
    const accessToken = await issueAccessToken(presented.user, family.familyId);
    const completedAt = await this.refreshClock(tx);
    if (presented.absoluteExpiresAt <= completedAt) {
      await this.revokeFamilyRows(tx, family);
      return { outcome: 'revoked' };
    }
    if (outsideGrace(rotatedAt, completedAt)) {
      await this.revokeFamilyRows(tx, family);
      return { outcome: 'reused' };
    }
    if (presented.expiresAt <= completedAt || successor.expiresAt <= completedAt || tip.expiresAt <= completedAt) {
      return { outcome: 'revoked' };
    }
    return { outcome: 'issued', accessToken, refreshToken, refreshExpiresAt: successor.expiresAt };
  }

  private findFamilyTips(tx: Prisma.TransactionClient, family: FamilyIdentity) {
    return tx.session.findMany({
      where: { ...family, rotatedAt: null, revokedAt: null },
      select: { id: true, expiresAt: true, absoluteExpiresAt: true, replacedBySessionId: true },
      take: 2,
    });
  }

  private async refreshClock(tx: Prisma.TransactionClient): Promise<Date> {
    // Use the database clock on both sides of potentially slow work so a replica's
    // wall clock cannot shorten or extend the shared grace deadline.
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    if (!clock) throw new Error('Refresh clock is unavailable');
    return clock.now;
  }

  private async reachesRefreshTip(
    tx: Prisma.TransactionClient,
    successor: Session,
    tipId: string,
    now: Date,
  ): Promise<boolean> {
    // UNION deduplicates visited rows: a corrupt cycle cannot run forever.
    const [result] = await tx.$queryRaw<{ connected: boolean }[]>`
      WITH RECURSIVE chain AS (
        SELECT id, replaced_by_session_id, rotated_at
        FROM sessions
        WHERE id = ${successor.id}::uuid
          AND tenant_id = ${successor.tenantId}::uuid
          AND user_id = ${successor.userId}::uuid
          AND family_id = ${successor.familyId}::uuid
        UNION
        SELECT child.id, child.replaced_by_session_id, child.rotated_at
        FROM chain
        JOIN sessions AS child ON child.id = chain.replaced_by_session_id
        WHERE child.tenant_id = ${successor.tenantId}::uuid
          AND child.user_id = ${successor.userId}::uuid
          AND child.family_id = ${successor.familyId}::uuid
          AND child.absolute_expires_at = ${successor.absoluteExpiresAt}
          AND child.expires_at > ${now}
          AND child.expires_at <= child.absolute_expires_at
          AND child.revoked_at IS NULL
          AND (
            (child.rotated_at IS NULL AND child.replaced_by_session_id IS NULL)
            OR child.rotated_at BETWEEN chain.rotated_at AND ${now}
          )
      )
      SELECT EXISTS (SELECT 1 FROM chain WHERE id = ${tipId}::uuid) AS connected
    `;
    return result?.connected === true;
  }

  private async rejectRefreshIntegrity(
    tx: Prisma.TransactionClient,
    family: FamilyIdentity,
    reason: 'legacy_successor' | 'refresh_integrity_mismatch',
  ): Promise<RefreshResult> {
    if (await this.revokeFamilyRows(tx, family)) {
      await this.audit.record(tx, {
        tenantId: family.tenantId,
        actorType: 'SYSTEM',
        action: 'auth.session.revoked',
        entityType: 'session_family',
        entityId: family.familyId,
        metadata: { reason },
      });
    }
    return { outcome: 'revoked' };
  }

  async revokeFamily(family: FamilyIdentity): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (!await this.lockOwner(tx, family)) return;
      const revoked = await this.revokeFamilyRows(tx, family);
      if (revoked > 0) {
        await this.audit.record(tx, {
          tenantId: family.tenantId,
          actorUserId: family.userId,
          actorType: 'USER',
          action: 'auth.logout',
          entityType: 'session_family',
          entityId: family.familyId,
          metadata: { reason: 'logout' },
        });
      }
    });
  }

  private async lockOwner(
    tx: Prisma.TransactionClient,
    { tenantId, userId }: FamilyIdentity,
  ): Promise<boolean> {
    const owners = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
      FOR NO KEY UPDATE
    `;
    return owners.length === 1;
  }

  private async revokeFamilyRows(tx: Prisma.TransactionClient, family: FamilyIdentity): Promise<number> {
    const revoked = await tx.session.updateMany({
      where: { ...family, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return revoked.count;
  }
}
