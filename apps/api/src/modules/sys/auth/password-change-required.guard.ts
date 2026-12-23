import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { authErrors } from './auth.errors';
import { PrincipalRequest } from './auth.guard';

/**
 * Blocks normal authenticated operations while a password change is mandatory.
 * Only password-management routes (change-password) and logout omit this guard.
 * A restricted token carries `mcp: true`; the database flag is re-checked so the
 * restriction is lifted immediately after a successful change.
 */
@Injectable()
export class PasswordChangeRequiredGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = request.principal;
    if (!principal?.mcp) {
      return true;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: principal.sub },
      select: { mustChangePassword: true },
    });
    if (!user?.mustChangePassword) {
      return true;
    }

    throw authErrors.passwordChangeRequired();
  }
}
