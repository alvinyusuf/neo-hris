import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { authErrors } from './auth.errors';
import { PrincipalRequest } from './auth.guard';

/**
 * Blocks normal authenticated operations while a password change is mandatory.
 * AuthGuard resolves the current database flag before this guard runs.
 * Only password-management routes (change-password) and logout omit this guard.
 */
@Injectable()
export class PasswordChangeRequiredGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    if (request.principal?.mcp) {
      throw authErrors.passwordChangeRequired();
    }
    return true;
  }
}
