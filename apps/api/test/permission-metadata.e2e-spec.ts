import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS } from '../src/modules/sys/auth/permissions';
import {
  ANY_PERMISSIONS_KEY,
  PERMISSIONS_KEY,
  PermissionsGuard,
  RequireAnyPermissions,
  RequirePermissions,
} from '../src/modules/sys/auth/permissions.guard';

describe('permission metadata guard', () => {
  const guard = new PermissionsGuard(new Reflector());

  function context(required: unknown, anyOf: unknown, role = 'EMPLOYEE'): ExecutionContext {
    class Controller {}
    const handler = () => undefined;
    if (required !== undefined) Reflect.defineMetadata(PERMISSIONS_KEY, required, handler);
    if (anyOf !== undefined) Reflect.defineMetadata(ANY_PERMISSIONS_KEY, anyOf, handler);
    return {
      getHandler: () => handler,
      getClass: () => Controller,
      switchToHttp: () => ({ getRequest: () => ({ principal: { role } }) }),
    } as unknown as ExecutionContext;
  }

  const own = PERMISSIONS.employeeReadOwn;
  const manage = PERMISSIONS.employeeManage;
  const unknown = 'employee:unregistered';

  it.each<[string, unknown, unknown]>([
    ['missing', undefined, undefined],
    ['empty', [], []],
    ['empty required declaration beside a granted alternative', [], [own]],
    ['empty alternative declaration beside a granted requirement', [own], []],
    ['unknown required permission', [unknown], undefined],
    ['unknown alternative permission', undefined, [unknown]],
    ['unknown alternative beside a granted permission', undefined, [own, unknown]],
    ['non-array required declaration', {}, [own]],
    ['non-array alternative declaration', [own], {}],
    ['null required declaration', null, [own]],
    ['non-string alternative beside a granted permission', undefined, [own, 42]],
  ])('rejects %s metadata with AUTH_FORBIDDEN', (_label, required, anyOf) => {
    expect(() => guard.canActivate(context(required, anyOf))).toThrow(
      expect.objectContaining({ code: 'AUTH_FORBIDDEN', status: 403 }),
    );
  });

  it('denies a valid declaration when the role lacks a required permission', () => {
    expect(() => guard.canActivate(context([manage], [own]))).toThrow(
      expect.objectContaining({ code: 'AUTH_FORBIDDEN', status: 403 }),
    );
  });

  it('allows a known granted alternative when every required permission is granted', () => {
    const request = context(undefined, undefined);
    const handler = request.getHandler();
    const controller = request.getClass();
    RequirePermissions(own)(controller);
    RequireAnyPermissions(manage, own)(controller.prototype, 'handler', { value: handler });

    expect(guard.canActivate(request)).toBe(true);
  });
});
