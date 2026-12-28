import { Injectable } from '@nestjs/common';
import { Employee, Prisma, Session, Tenant, User } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export type SessionWithRelations = Session & { user: User; tenant: Tenant };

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

  findSessionByRefreshHash(refreshTokenHash: string): Promise<SessionWithRelations | null> {
    return this.prisma.session.findUnique({
      where: { refreshTokenHash },
      include: { user: true, tenant: true },
    });
  }

  findSessionById(id: string): Promise<Session | null> {
    return this.prisma.session.findUnique({ where: { id } });
  }

  findActiveSessionByFamily(familyId: string): Promise<Session | null> {
    return this.prisma.session.findFirst({
      where: { familyId, revokedAt: null, rotatedAt: null },
      orderBy: { createdAt: 'desc' },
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

  async revokeMismatchedFamily(session: Pick<Session, 'familyId' | 'tenantId' | 'userId'>): Promise<void> {
    const { familyId, tenantId, userId } = session;
    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.session.updateMany({
        where: { familyId, tenantId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count > 0) {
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

  /**
   * Rotates one refresh token atomically. The conditional update guarantees a
   * single rotation even under concurrent refreshes; a second caller gets
   * `rotated: false` and must resolve grace/reuse from the stored state.
   */
  async rotateSession(
    sessionId: string,
    successor: Prisma.SessionUncheckedCreateInput,
  ): Promise<{ rotated: boolean; successor?: Session }> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.session.updateMany({
        where: {
          id: sessionId,
          rotatedAt: null,
          revokedAt: null,
          absoluteExpiresAt: { gt: now },
        },
        data: { rotatedAt: now },
      });
      if (updated.count === 0) {
        return { rotated: false };
      }
      const created = await tx.session.create({ data: successor });
      await tx.session.update({
        where: { id: sessionId },
        data: { replacedBySessionId: created.id },
      });
      return { rotated: true, successor: created };
    });
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
