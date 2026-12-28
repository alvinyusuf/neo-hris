import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { authErrors } from './auth.errors';
import { PrincipalRequest } from './auth.guard';
import { PERMISSIONS, permissionsForRole } from './permissions';

export const PERMISSIONS_KEY = 'required_permissions';
export const ANY_PERMISSIONS_KEY = 'any_permissions';

const knownPermissions = new Set<string>(Object.values(PERMISSIONS));

function readPermissions(metadata: unknown): string[] {
  if (metadata === undefined) return [];
  if (!Array.isArray(metadata) || metadata.length === 0) {
    throw authErrors.forbidden();
  }
  const permissions: unknown[] = [...metadata];
  if (!permissions.every((permission): permission is string =>
    typeof permission === 'string' && knownPermissions.has(permission),
  )) {
    throw authErrors.forbidden();
  }
  return permissions;
}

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
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = request.principal;
    if (!principal) {
      throw authErrors.unauthenticated();
    }

    const targets = [context.getHandler(), context.getClass()];
    const required = readPermissions(this.reflector.getAllAndOverride<unknown>(PERMISSIONS_KEY, targets));
    const anyOf = readPermissions(this.reflector.getAllAndOverride<unknown>(ANY_PERMISSIONS_KEY, targets));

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
