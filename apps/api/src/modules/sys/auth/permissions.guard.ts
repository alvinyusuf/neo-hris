import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { authErrors } from './auth.errors';
import { PrincipalRequest } from './auth.guard';
import { permissionsForRole } from './permissions';

export const PERMISSIONS_KEY = 'required_permissions';
export const ANY_PERMISSIONS_KEY = 'any_permissions';

/** Declares permissions that must all be held. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** Declares a set where at least one permission must be held. */
export const RequireAnyPermissions = (...permissions: string[]) =>
  SetMetadata(ANY_PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const anyOf =
      this.reflector.getAllAndOverride<string[]>(ANY_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = request.principal;
    if (!principal) {
      throw authErrors.unauthenticated();
    }

    // Deny by default: a guarded route with no declaration is rejected.
    if (required.length === 0 && anyOf.length === 0) {
      throw authErrors.forbidden();
    }

    const granted: string[] = permissionsForRole(principal.role);
    if (required.some((permission) => !granted.includes(permission))) {
      throw authErrors.forbidden();
    }
    if (anyOf.length > 0 && !anyOf.some((permission) => granted.includes(permission))) {
      throw authErrors.forbidden();
    }
    return true;
  }
}
