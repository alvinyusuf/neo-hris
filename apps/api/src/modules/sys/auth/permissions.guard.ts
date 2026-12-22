import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { authErrors } from './auth.errors';
import { PrincipalRequest } from './auth.guard';
import { permissionsForRole } from './permissions';

export const PERMISSIONS_KEY = 'required_permissions';

/** Declares the permissions a route requires; enforced by PermissionsGuard. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = request.principal;
    if (!principal) {
      throw authErrors.unauthenticated();
    }

    // Deny by default: a guarded route without an explicit permission
    // declaration is rejected rather than silently allowed.
    if (required.length === 0) {
      throw authErrors.forbidden();
    }

    const granted: string[] = permissionsForRole(principal.role);
    if (required.some((permission) => !granted.includes(permission))) {
      throw authErrors.forbidden();
    }
    return true;
  }
}
