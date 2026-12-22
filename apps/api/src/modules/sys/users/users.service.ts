import { HttpException, Injectable } from '@nestjs/common';
import { hash as argon2Hash } from '@node-rs/argon2';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ARGON2_OPTIONS } from '../auth/auth.constants';
import { AuthPrincipal } from '../auth/auth.guard';
import { ResetPasswordDto } from './dto/reset-password.dto';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  404: 'Not Found',
};

function problem(status: number, code: string, detail: string): HttpException {
  return new HttpException(
    { type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code },
    status,
  );
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * D-014/D-017: admin-assisted reset. The temporary password is supplied by the
   * caller, never returned or logged; all sessions are revoked and the next
   * login is restricted to a forced password change.
   */
  async resetPassword(
    principal: AuthPrincipal,
    userId: string,
    dto: ResetPasswordDto,
  ): Promise<void> {
    if (!isUUID(userId)) {
      throw problem(400, 'BAD_REQUEST', 'user id must be a UUID.');
    }
    if (!dto.temporary_password || dto.temporary_password.length < 12) {
      throw problem(400, 'AUTH_PASSWORD_POLICY', 'The temporary password fails the policy.');
    }

    const user = await this.prisma.user.findFirst({
      where: { tenantId: principal.tid, id: userId },
      select: { id: true },
    });
    if (!user) {
      throw problem(404, 'NOT_FOUND', 'User not found.');
    }

    const passwordHash = await argon2Hash(dto.temporary_password, ARGON2_OPTIONS);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: true },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'auth.password.reset',
        entityType: 'user',
        entityId: userId,
        metadata: { reason: dto.reason ?? null },
      });
    });
  }
}
