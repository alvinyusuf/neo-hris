import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContext } from '../common/tenant/tenant-context';

/**
 * Business models whose rows are always tenant-owned. Platform/auth tables are
 * outside this registry on purpose: they are pre-authentication or platform
 * scoped, and their explicit tenant filters remain the enforcement.
 */
export const TENANT_ENFORCED_MODELS = new Set([
  'Employee',
  'Department',
  'Position',
  'WorkLocation',
  'EmergencyContact',
  'AttendanceEvent',
  'AttendanceDay',
  'LeaveType',
  'LeaveBalance',
  'LeaveBalanceTransaction',
  'LeaveRequest',
  'Holiday',
]);

function mergeTenant(where: unknown, tenantId: string): Record<string, unknown> {
  return { AND: [{ tenantId }, (where as Record<string, unknown> | undefined) ?? {}] };
}

function containsTenantId(value: unknown, tenantId: string): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }
  if ((value as Record<string, unknown>).tenantId === tenantId) {
    return true;
  }
  return Object.values(value as Record<string, unknown>).some((nested) =>
    containsTenantId(nested, tenantId),
  );
}

/**
 * Default-deny tenant extension for the enforced models. It fails closed when
 * no tenant context exists. Raw SQL (`$queryRaw`/`$executeRaw`) is NOT covered
 * by this extension and must keep explicit tenant predicates.
 */
export const tenantExtension = (tenantContext: TenantContext) =>
  Prisma.defineExtension({
    name: 'tenant-isolation',
    query: {
      $allOperations({ model, operation, args, query }) {
        if (!model || !TENANT_ENFORCED_MODELS.has(model)) {
          return query(args);
        }

        const store = tenantContext.get();
        if (!store?.tenantId) {
          throw new ForbiddenException('Tenant context is required');
        }
        const tenantId = store.tenantId;
        const nextArgs = (args ?? {}) as Record<string, unknown>;

        switch (operation) {
          case 'findUnique':
          case 'findUniqueOrThrow': {
            if (!containsTenantId(nextArgs.where, tenantId)) {
              throw new ForbiddenException('Tenant-scoped unique lookup requires tenantId');
            }
            break;
          }
          case 'findFirst':
          case 'findFirstOrThrow':
          case 'findMany':
          case 'updateMany':
          case 'deleteMany':
          case 'count':
          case 'aggregate':
          case 'groupBy':
            nextArgs.where = mergeTenant(nextArgs.where, tenantId);
            break;
          case 'update':
          case 'delete':
            // Extended where-unique accepts extra non-unique filters only as
            // top-level fields, not inside an AND.
            nextArgs.where = {
              ...((nextArgs.where as object | undefined) ?? {}),
              tenantId,
            };
            break;
          case 'upsert':
            nextArgs.where = {
              ...((nextArgs.where as object | undefined) ?? {}),
              tenantId,
            };
            nextArgs.create = { ...(nextArgs.create as object), tenantId };
            break;
          case 'create': {
            const data = nextArgs.data as Record<string, unknown>;
            if (data.tenantId && data.tenantId !== tenantId) {
              throw new ForbiddenException('Cross-tenant write rejected');
            }
            nextArgs.data = { ...data, tenantId };
            break;
          }
          case 'createMany': {
            const rows = nextArgs.data as Record<string, unknown>[];
            nextArgs.data = rows.map((row) => {
              if (row.tenantId && row.tenantId !== tenantId) {
                throw new ForbiddenException('Cross-tenant write rejected');
              }
              return { ...row, tenantId };
            });
            break;
          }
          default:
            break;
        }

        return query(nextArgs);
      },
    },
  });
