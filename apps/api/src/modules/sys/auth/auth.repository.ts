import { Injectable } from '@nestjs/common';
import { Employee, Prisma, Session, Tenant, User } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { REFRESH_GRACE_SECONDS, REFRESH_TOKEN_TTL_DAYS } from './auth.constants';

type FamilyIdentity = Pick<Session, 'familyId' | 'tenantId' | 'userId'>;
type RefreshLookup = FamilyIdentity & Pick<Session, 'id' | 'refreshTokenHash'>;
type RefreshUser = Pick<User, 'id' | 'tenantId' | 'role' | 'mustChangePassword'>;
type RefreshResult =
  | { outcome: 'rotated'; accessToken: string }
  | { outcome: 'revoked' | 'reused' };

@Injectable()
export class AuthRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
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
   */
  async changePassword(userId: string, passwordHash: string, currentFamilyId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      });
      await tx.session.updateMany({
        where: { userId, familyId: { not: currentFamilyId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async rotateRefreshSession(
    lookup: RefreshLookup,
    nextHash: string,
    issueAccessToken: (user: RefreshUser, familyId: string) => Promise<string>,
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

      const now = new Date();
      if (presented.revokedAt || presented.absoluteExpiresAt <= now) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.rotatedAt &&
          now.getTime() - presented.rotatedAt.getTime() > REFRESH_GRACE_SECONDS * 1000) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'reused' };
      }
      if (presented.user.status !== 'ACTIVE' || presented.tenant.status !== 'ACTIVE') {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.expiresAt <= now) return { outcome: 'revoked' };

      const eligible = {
        ...family,
        absoluteExpiresAt: presented.absoluteExpiresAt,
        expiresAt: { gt: now },
        revokedAt: null,
      };
      let rotationId = presented.id;
      let graceSuccessorExpiresAt: Date | undefined;
      if (presented.rotatedAt) {
        if (!presented.replacedBySessionId) {
          await this.revokeFamilyRows(tx, family);
          return { outcome: 'reused' };
        }
        const successor = await tx.session.findFirst({
          where: { ...eligible, id: presented.replacedBySessionId },
          select: { id: true, rotatedAt: true, expiresAt: true },
        });
        if (!successor) return { outcome: 'revoked' };
        graceSuccessorExpiresAt = successor.expiresAt;

        // Existing grace recovery remains distinct from the pending AUTH-P-10
        // contract correction. Never return a successful access-only response.
        if (successor.rotatedAt) {
          const active = await tx.session.findFirst({
            where: { ...eligible, rotatedAt: null },
            select: { id: true },
            orderBy: { createdAt: 'desc' },
          });
          if (!active) return { outcome: 'revoked' };
          rotationId = active.id;
        } else {
          rotationId = successor.id;
        }
      }

      const rotationTime = new Date();
      if (presented.absoluteExpiresAt <= rotationTime) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'revoked' };
      }
      if (presented.rotatedAt &&
          rotationTime.getTime() - presented.rotatedAt.getTime() > REFRESH_GRACE_SECONDS * 1000) {
        await this.revokeFamilyRows(tx, family);
        return { outcome: 'reused' };
      }
      if (presented.expiresAt <= rotationTime ||
          (graceSuccessorExpiresAt && graceSuccessorExpiresAt <= rotationTime)) {
        return { outcome: 'revoked' };
      }
      const updated = await tx.session.updateMany({
        where: {
          ...eligible,
          id: rotationId,
          rotatedAt: null,
          expiresAt: { gt: rotationTime },
        },
        data: { rotatedAt: rotationTime },
      });
      if (updated.count !== 1) return { outcome: 'revoked' };
      const created = await tx.session.create({
        data: {
          ...family,
          refreshTokenHash: nextHash,
          absoluteExpiresAt: presented.absoluteExpiresAt,
          expiresAt: new Date(Math.min(
            rotationTime.getTime() + REFRESH_TOKEN_TTL_DAYS * 86_400_000,
            presented.absoluteExpiresAt.getTime(),
          )),
        },
      });
      await tx.session.update({
        where: { id: rotationId },
        data: { replacedBySessionId: created.id },
      });
      const accessToken = await issueAccessToken(presented.user, family.familyId);
      return { outcome: 'rotated', accessToken };
    });
  }

  async revokeFamily(family: FamilyIdentity): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (!await this.lockOwner(tx, family)) return;
      await this.revokeFamilyRows(tx, family);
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
