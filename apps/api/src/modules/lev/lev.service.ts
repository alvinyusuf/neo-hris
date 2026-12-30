import { Injectable } from '@nestjs/common';
import {
  Holiday,
  LeaveBalance,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveType,
  Prisma,
} from '@prisma/client';
import { isUUID } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../sys/audit/audit.service';
import { AuthPrincipal } from '../sys/auth/auth.guard';
import { PERMISSIONS, permissionsForRole } from '../sys/auth/permissions';
import {
  HolidayCreateDto,
  HolidayListQueryDto,
  LeaveBalanceQueryDto,
  LeaveCancelDto,
  LeaveDecisionDto,
  LeaveRequestCreateDto,
  LeaveRequestListQueryDto,
  LeaveTypeCreateDto,
  LeaveTypeUpdateDto,
} from './dto/leave.dto';
import { levErrors } from './lev.errors';

type Tx = Prisma.TransactionClient;
const ACTIVE_STATUSES: LeaveRequestStatus[] = ['PENDING', 'APPROVED'];

function dateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

function workingDays(start: Date, end: Date, holidays: ReadonlySet<string>): number {
  let count = 0;
  for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const day = cursor.getUTCDay();
    const key = cursor.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidays.has(key)) {
      count += 1;
    }
  }
  return count;
}

function availableDays(balance: LeaveBalance): number {
  return Number(balance.entitlementDays) - Number(balance.usedDays) - Number(balance.pendingDays);
}

function requestResponse(request: LeaveRequest) {
  return {
    id: request.id,
    employee_id: request.employeeId,
    leave_type_id: request.leaveTypeId,
    start_date: request.startDate.toISOString().slice(0, 10),
    end_date: request.endDate.toISOString().slice(0, 10),
    working_days: Number(request.workingDays),
    status: request.status,
    reason: request.reason,
    approver_employee_id: request.approverEmployeeId,
    decided_by_user_id: request.decidedByUserId,
    decided_at: request.decidedAt?.toISOString() ?? null,
    decision_note: request.decisionNote,
    cancelled_at: request.cancelledAt?.toISOString() ?? null,
    created_at: request.createdAt.toISOString(),
    updated_at: request.updatedAt.toISOString(),
  };
}

function typeResponse(type: LeaveType) {
  return {
    id: type.id,
    name: type.name,
    code: type.code,
    deducts_balance: type.deductsBalance,
    is_active: type.isActive,
  };
}

function holidayResponse(holiday: Holiday) {
  return {
    id: holiday.id,
    holiday_date: holiday.holidayDate.toISOString().slice(0, 10),
    name: holiday.name,
  };
}

function balanceResponse(balance: LeaveBalance & { leaveType?: LeaveType | null }) {
  return {
    id: balance.id,
    employee_id: balance.employeeId,
    leave_type_id: balance.leaveTypeId,
    leave_year: balance.leaveYear,
    entitlement_days: Number(balance.entitlementDays),
    used_days: Number(balance.usedDays),
    pending_days: Number(balance.pendingDays),
    available_days: availableDays(balance),
    leave_type: balance.leaveType ? typeResponse(balance.leaveType) : undefined,
  };
}

@Injectable()
export class LevService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  countPendingRequests(tenantId: string): Promise<number> {
    return this.prisma.leaveRequest.count({ where: { tenantId, status: 'PENDING' } });
  }

  async listTypes(principal: AuthPrincipal) {
    const types = await this.prisma.leaveType.findMany({
      where: { tenantId: principal.tid },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return { data: types.map(typeResponse), pagination: { next_cursor: null, has_more: false } };
  }

  async createType(principal: AuthPrincipal, dto: LeaveTypeCreateDto) {
    const code = dto.code.trim();
    const name = dto.name.trim();
    if (!code || !name) {
      throw levErrors.validationFailed('name and code are required.');
    }
    if (
      await this.prisma.leaveType.findFirst({ where: { tenantId: principal.tid, code } })
    ) {
      throw levErrors.validationFailed('Leave-type code already exists in this tenant.');
    }
    const type = await this.prisma.$transaction(async (tx) => {
      const created = await tx.leaveType.create({
        data: {
          tenantId: principal.tid,
          name,
          code,
          deductsBalance: dto.deducts_balance ?? true,
          isActive: dto.is_active ?? true,
        },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'leave.type.created',
        entityType: 'leave_type',
        entityId: created.id,
      });
      return created;
    });
    return typeResponse(type);
  }

  async updateType(principal: AuthPrincipal, id: string, dto: LeaveTypeUpdateDto) {
    if (!isUUID(id)) {
      throw levErrors.badRequest('id must be a UUID.');
    }
    const existing = await this.prisma.leaveType.findFirst({
      where: { tenantId: principal.tid, id },
    });
    if (!existing) {
      throw levErrors.notFound();
    }
    const data: Prisma.LeaveTypeUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw levErrors.validationFailed('name must be non-empty.');
      }
      data.name = name;
    }
    if (dto.deducts_balance !== undefined) data.deductsBalance = dto.deducts_balance;
    if (dto.is_active !== undefined) data.isActive = dto.is_active;
    if (Object.keys(data).length === 0) {
      throw levErrors.validationFailed('At least one field is required.');
    }

    const type = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveType.update({
        where: { tenantId_id: { tenantId: principal.tid, id } },
        data,
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'leave.type.updated',
        entityType: 'leave_type',
        entityId: id,
      });
      return updated;
    });
    return typeResponse(type);
  }

  async listBalances(principal: AuthPrincipal, query: LeaveBalanceQueryDto) {
    const permissions = permissionsForRole(principal.role);
    const canReadTenant = permissions.includes(PERMISSIONS.leaveBalanceReadTenant);
    if (query.employee_id && !canReadTenant) {
      throw levErrors.forbidden();
    }

    let employeeId = query.employee_id;
    if (!canReadTenant) {
      const own = await this.userEmployeeId(principal.sub);
      if (!own) {
        return { data: [], pagination: { next_cursor: null, has_more: false } };
      }
      employeeId = own;
    }

    const balances = await this.prisma.leaveBalance.findMany({
      where: {
        tenantId: principal.tid,
        ...(employeeId ? { employeeId } : {}),
        ...(query.leave_year ? { leaveYear: query.leave_year } : {}),
      },
      include: { leaveType: true },
      orderBy: [{ leaveYear: 'desc' }, { id: 'asc' }],
    });
    return {
      data: balances.map(balanceResponse),
      pagination: { next_cursor: null, has_more: false },
    };
  }

  async listHolidays(principal: AuthPrincipal, query: HolidayListQueryDto) {
    const year = query.year;
    const where: Prisma.HolidayWhereInput = {
      tenantId: principal.tid,
      ...(year
        ? {
            holidayDate: {
              gte: new Date(Date.UTC(year, 0, 1)),
              lte: new Date(Date.UTC(year, 11, 31)),
            },
          }
        : {}),
    };
    const rows = await this.prisma.holiday.findMany({
      where,
      orderBy: [{ holidayDate: 'asc' }, { id: 'asc' }],
    });
    return {
      data: rows.map(holidayResponse),
      pagination: { next_cursor: null, has_more: false },
    };
  }

  async createHoliday(principal: AuthPrincipal, dto: HolidayCreateDto) {
    const holidayDate = dateOnly(dto.holiday_date);
    if (
      await this.prisma.holiday.findFirst({
        where: { tenantId: principal.tid, holidayDate },
      })
    ) {
      throw levErrors.conflict('A holiday already exists for that date.');
    }

    const holiday = await this.prisma.$transaction(async (tx) => {
      const row = await tx.holiday.create({
        data: { tenantId: principal.tid, holidayDate, name: dto.name.trim() },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'holiday.created',
        entityType: 'holiday',
        entityId: row.id,
      });
      return row;
    });
    return holidayResponse(holiday);
  }

  async deleteHoliday(principal: AuthPrincipal, id: string): Promise<void> {
    if (!isUUID(id)) {
      throw levErrors.badRequest('id must be a UUID.');
    }
    const holiday = await this.prisma.holiday.findFirst({
      where: { tenantId: principal.tid, id },
    });
    if (!holiday) {
      throw levErrors.notFound();
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.holiday.delete({ where: { id } });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'holiday.deleted',
        entityType: 'holiday',
        entityId: id,
      });
    });
  }

  private async userEmployeeId(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true },
    });
    return user?.employeeId ?? null;
  }

  async listRequests(principal: AuthPrincipal, query: LeaveRequestListQueryDto) {
    const scope = await this.readScope(principal);
    if (query.employee_id && !scope.tenant) {
      throw levErrors.forbidden();
    }

    const where: Prisma.LeaveRequestWhereInput = { tenantId: principal.tid };
    if (query.employee_id) {
      where.employeeId = query.employee_id;
    } else if (!scope.tenant) {
      if (scope.team && scope.ownEmployeeId) {
        where.OR = [
          { employeeId: scope.ownEmployeeId },
          { employee: { managerId: scope.ownEmployeeId } },
        ];
      } else if (scope.ownEmployeeId) {
        where.employeeId = scope.ownEmployeeId;
      } else {
        return { data: [], pagination: { next_cursor: null, has_more: false } };
      }
    }
    if (query.status) {
      where.status = query.status;
    }

    const limit = query.limit ?? 20;
    let cursorId: string | undefined;
    if (query.cursor) {
      cursorId = Buffer.from(query.cursor, 'base64url').toString();
      if (!isUUID(cursorId)) {
        throw levErrors.badRequest('Malformed cursor.');
      }
    }

    const rows = await this.prisma.leaveRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return {
      data: page.map(requestResponse),
      pagination: {
        next_cursor: hasMore && last ? Buffer.from(last.id).toString('base64url') : null,
        has_more: hasMore,
      },
    };
  }

  async getRequest(principal: AuthPrincipal, id: string) {
    if (!isUUID(id)) {
      throw levErrors.badRequest('id must be a UUID.');
    }
    const request = await this.prisma.leaveRequest.findFirst({
      where: { tenantId: principal.tid, id },
      include: { leaveType: true },
    });
    if (!request) {
      throw levErrors.requestNotFound();
    }
    await this.assertCanRead(principal, request);
    return {
      ...requestResponse(request),
      leave_type: request.leaveType ? typeResponse(request.leaveType) : undefined,
    };
  }

  async createRequest(principal: AuthPrincipal, dto: LeaveRequestCreateDto) {
    const employeeId = await this.userEmployeeId(principal.sub);
    if (!employeeId) {
      throw levErrors.validationFailed('The user is not linked to an employee.');
    }

    const start = dateOnly(dto.start_date);
    const end = dateOnly(dto.end_date);
    if (end < start) {
      throw levErrors.invalidRange();
    }

    const employee = await this.prisma.employee.findFirst({
      where: { tenantId: principal.tid, id: employeeId },
    });
    if (!employee || employee.status === 'RESIGNED' || employee.status === 'INACTIVE') {
      throw levErrors.validationFailed('The employee is inactive.');
    }

    const type = await this.prisma.leaveType.findFirst({
      where: { tenantId: principal.tid, id: dto.leave_type_id },
    });
    if (!type || !type.isActive) {
      throw levErrors.validationFailed('The leave type is unknown or inactive.');
    }

    const holidayRows = await this.prisma.holiday.findMany({
      where: { tenantId: principal.tid, holidayDate: { gte: start, lte: end } },
      select: { holidayDate: true },
    });
    const holidayKeys = new Set(
      holidayRows.map((holiday) => holiday.holidayDate.toISOString().slice(0, 10)),
    );
    const days = workingDays(start, end, holidayKeys);
    if (days <= 0) {
      throw levErrors.noWorkingDay();
    }

    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: principal.tid },
    });
    const leaveYear = start.getUTCFullYear();
    const requestId = randomUUID();

    await this.prisma.$transaction(async (tx) => {
      // Serialize overlapping submissions for the same employee.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${employeeId}))`;

      const overlap = await tx.leaveRequest.count({
        where: {
          tenantId: principal.tid,
          employeeId,
          status: { in: ACTIVE_STATUSES },
          startDate: { lte: end },
          endDate: { gte: start },
        },
      });
      if (overlap > 0) {
        throw levErrors.overlap();
      }

      let balance: LeaveBalance | null = null;
      if (type.deductsBalance) {
        balance = await this.lockBalance(
          tx,
          principal.tid,
          employeeId,
          type.id,
          leaveYear,
          tenant.annualLeaveEntitlementDays,
        );
        if (availableDays(balance) < days) {
          throw levErrors.insufficientBalance();
        }
      }

      await tx.leaveRequest.create({
        data: {
          id: requestId,
          tenantId: principal.tid,
          employeeId,
          leaveTypeId: type.id,
          startDate: start,
          endDate: end,
          workingDays: new Prisma.Decimal(days),
          reason: dto.reason ?? null,
        },
      });

      if (balance) {
        const updated = await tx.leaveBalance.update({
          where: { tenantId_id: { tenantId: principal.tid, id: balance.id } },
          data: { pendingDays: { increment: new Prisma.Decimal(days) } },
        });
        await this.ledger(tx, updated, 'PENDING', days, requestId, `submit:${requestId}`);
      }

      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'leave.request.submitted',
        entityType: 'leave_request',
        entityId: requestId,
      });
    });

    return this.getRequest(principal, requestId);
  }

  private async readScope(principal: AuthPrincipal) {
    const permissions = permissionsForRole(principal.role);
    return {
      tenant: permissions.includes(PERMISSIONS.leaveReadTenant),
      team: permissions.includes(PERMISSIONS.leaveReadTeam),
      ownEmployeeId: await this.userEmployeeId(principal.sub),
    };
  }

  private async assertCanRead(principal: AuthPrincipal, request: LeaveRequest): Promise<void> {
    const scope = await this.readScope(principal);
    if (scope.tenant) {
      return;
    }
    if (scope.ownEmployeeId && request.employeeId === scope.ownEmployeeId) {
      return;
    }
    if (scope.team && scope.ownEmployeeId) {
      const employee = await this.prisma.employee.findFirst({
        where: { tenantId: principal.tid, id: request.employeeId },
        select: { managerId: true },
      });
      if (employee?.managerId === scope.ownEmployeeId) {
        return;
      }
    }
    throw levErrors.forbidden();
  }

  async approve(principal: AuthPrincipal, id: string, dto: LeaveDecisionDto) {
    return this.decide(principal, id, 'APPROVED', dto);
  }

  async reject(principal: AuthPrincipal, id: string, dto: LeaveDecisionDto) {
    return this.decide(principal, id, 'REJECTED', dto);
  }

  private async decide(
    principal: AuthPrincipal,
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    dto: LeaveDecisionDto,
  ) {
    if (!isUUID(id)) {
      throw levErrors.badRequest('id must be a UUID.');
    }
    const deciderEmployeeId = await this.userEmployeeId(principal.sub);
    const permissions = permissionsForRole(principal.role);

    await this.prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, principal.tid, id);
      if (request.status !== 'PENDING') {
        throw levErrors.invalidState();
      }

      const target = await tx.employee.findFirst({
        where: { tenantId: principal.tid, id: request.employeeId },
      });
      if (!target) {
        throw levErrors.validationFailed('The requesting employee no longer exists.');
      }
      if (deciderEmployeeId && deciderEmployeeId === request.employeeId) {
        throw levErrors.selfApproval();
      }
      const isManager =
        deciderEmployeeId !== null &&
        target.managerId === deciderEmployeeId &&
        permissions.includes(PERMISSIONS.leaveDecideTeam);
      const isFallback =
        target.managerId === null && permissions.includes(PERMISSIONS.leaveDecideFallback);
      if (!isManager && !isFallback) {
        throw levErrors.notApprover();
      }

      const type = await tx.leaveType.findFirst({
        where: { tenantId: principal.tid, id: request.leaveTypeId },
      });
      if (!type) {
        throw levErrors.validationFailed('The leave type no longer exists.');
      }

      const days = Number(request.workingDays);
      if (type.deductsBalance) {
        const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: principal.tid } });
        const balance = await this.lockBalance(
          tx,
          principal.tid,
          request.employeeId,
          request.leaveTypeId,
          request.startDate.getUTCFullYear(),
          tenant.annualLeaveEntitlementDays,
        );
        if (Number(balance.pendingDays) < days) {
          throw levErrors.invalidState();
        }

        if (decision === 'APPROVED') {
          const updated = await tx.leaveBalance.update({
            where: { tenantId_id: { tenantId: principal.tid, id: balance.id } },
            data: {
              pendingDays: { decrement: new Prisma.Decimal(days) },
              usedDays: { increment: new Prisma.Decimal(days) },
            },
          });
          await this.ledger(tx, updated, 'PENDING', -days, id, `approve:${id}:pending`);
          await this.ledger(tx, updated, 'USED', days, id, `approve:${id}:used`);
        } else {
          const updated = await tx.leaveBalance.update({
            where: { tenantId_id: { tenantId: principal.tid, id: balance.id } },
            data: { pendingDays: { decrement: new Prisma.Decimal(days) } },
          });
          await this.ledger(tx, updated, 'PENDING', -days, id, `reject:${id}`);
        }
      }

      await tx.leaveRequest.update({
        where: { id },
        data: {
          status: decision,
          approverEmployeeId: deciderEmployeeId,
          decidedByUserId: principal.sub,
          decidedAt: new Date(),
          decisionNote: dto.note ?? null,
        },
      });

      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: decision === 'APPROVED' ? 'leave.request.approved' : 'leave.request.rejected',
        entityType: 'leave_request',
        entityId: id,
      });
    });

    return this.getRequest(principal, id);
  }

  async cancel(principal: AuthPrincipal, id: string, dto: LeaveCancelDto) {
    if (!isUUID(id)) {
      throw levErrors.badRequest('id must be a UUID.');
    }
    const ownEmployeeId = await this.userEmployeeId(principal.sub);
    const permissions = permissionsForRole(principal.role);

    await this.prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, principal.tid, id);
      const type = await tx.leaveType.findFirst({
        where: { tenantId: principal.tid, id: request.leaveTypeId },
      });
      if (!type) {
        throw levErrors.validationFailed('The leave type no longer exists.');
      }
      const days = Number(request.workingDays);
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: principal.tid } });

      if (request.status === 'PENDING') {
        if (!ownEmployeeId || request.employeeId !== ownEmployeeId) {
          throw levErrors.forbidden();
        }
        if (type.deductsBalance) {
          const balance = await this.lockBalance(
            tx,
            principal.tid,
            request.employeeId,
            request.leaveTypeId,
            request.startDate.getUTCFullYear(),
            tenant.annualLeaveEntitlementDays,
          );
          if (Number(balance.pendingDays) < days) {
            throw levErrors.invalidState();
          }
          const updated = await tx.leaveBalance.update({
            where: { tenantId_id: { tenantId: principal.tid, id: balance.id } },
            data: { pendingDays: { decrement: new Prisma.Decimal(days) } },
          });
          await this.ledger(tx, updated, 'PENDING', -days, id, `cancel:${id}`);
        }
      } else if (request.status === 'APPROVED') {
        if (!permissions.includes(PERMISSIONS.leaveCancelApproved)) {
          throw levErrors.forbidden();
        }
        if (type.deductsBalance) {
          const balance = await this.lockBalance(
            tx,
            principal.tid,
            request.employeeId,
            request.leaveTypeId,
            request.startDate.getUTCFullYear(),
            tenant.annualLeaveEntitlementDays,
          );
          if (Number(balance.usedDays) < days) {
            throw levErrors.invalidState();
          }
          const updated = await tx.leaveBalance.update({
            where: { tenantId_id: { tenantId: principal.tid, id: balance.id } },
            data: { usedDays: { decrement: new Prisma.Decimal(days) } },
          });
          await this.ledger(tx, updated, 'USED', -days, id, `cancel-approved:${id}`);
        }
      } else {
        throw levErrors.invalidState();
      }

      await tx.leaveRequest.update({
        where: { id },
        data: { status: 'CANCELLED', cancelledAt: new Date(), decisionNote: dto.reason ?? null },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'leave.request.cancelled',
        entityType: 'leave_request',
        entityId: id,
      });
    });

    return this.getRequest(principal, id);
  }

  private async lockRequest(tx: Tx, tenantId: string, id: string): Promise<LeaveRequest> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "leave_requests"
       WHERE "id" = ${id}::uuid AND "tenant_id" = ${tenantId}::uuid
       FOR UPDATE`;
    if (rows.length === 0) {
      throw levErrors.requestNotFound();
    }
    return tx.leaveRequest.findFirstOrThrow({ where: { id, tenantId } });
  }

  private async lockBalance(
    tx: Tx,
    tenantId: string,
    employeeId: string,
    leaveTypeId: string,
    leaveYear: number,
    entitlement: Prisma.Decimal,
  ): Promise<LeaveBalance> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "leave_balances"
       WHERE "tenant_id" = ${tenantId}::uuid
         AND "employee_id" = ${employeeId}::uuid
         AND "leave_type_id" = ${leaveTypeId}::uuid
         AND "leave_year" = ${leaveYear}
       FOR UPDATE`;
    if (rows.length > 0) {
      return tx.leaveBalance.findFirstOrThrow({
        where: { tenantId, id: rows[0]!.id },
      });
    }
    return tx.leaveBalance.create({
      data: { tenantId, employeeId, leaveTypeId, leaveYear, entitlementDays: entitlement },
    });
  }

  private async ledger(
    tx: Tx,
    balance: LeaveBalance,
    component: 'ENTITLEMENT' | 'USED' | 'PENDING',
    delta: number,
    requestId: string,
    key: string,
  ): Promise<void> {
    await tx.leaveBalanceTransaction.create({
      data: {
        tenantId: balance.tenantId,
        leaveBalanceId: balance.id,
        component,
        deltaDays: new Prisma.Decimal(delta),
        availableAfter: new Prisma.Decimal(availableDays(balance)),
        referenceType: 'leave_request',
        referenceId: requestId,
        idempotencyKey: key,
      },
    });
  }
}
