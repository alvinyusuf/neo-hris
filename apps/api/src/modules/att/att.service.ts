import { Injectable } from '@nestjs/common';
import { AttendanceDay, AttendanceEvent, AttendanceEventType, Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { AuthPrincipal } from '../sys/auth/auth.guard';
import { PERMISSIONS, permissionsForRole } from '../sys/auth/permissions';
import { AttRepository } from './att.repository';
import { AttendanceRetentionService } from './att.retention';
import { attErrors } from './att.errors';
import { haversineMeters, minutesOfDay, resolveTimezone, zonedWorkDate } from './att.time';
import { ClockDto } from './dto/clock.dto';
import {
  AttendanceDayListQueryDto,
  AttendanceEventListQueryDto,
} from './dto/attendance-list-query.dto';

interface EmployeeIdentity {
  full_name: string;
  employee_no: string;
}

interface AttendanceEmployeeProjection {
  employee?: EmployeeIdentity | null;
}

export interface AttendanceEventView extends AttendanceEmployeeProjection {
  id: string;
  employee_id: string;
  type: AttendanceEventType;
  occurred_at: string;
  source: string;
  latitude: number | null;
  longitude: number | null;
  accuracy_m: number | null;
  work_location_id: string | null;
  created_at: string;
}

export interface AttendanceDayView extends AttendanceEmployeeProjection {
  id: string;
  employee_id: string;
  work_date: string;
  first_clock_in_at: string | null;
  last_clock_out_at: string | null;
  is_late: boolean;
  late_minutes: number;
}

export interface ClockResult {
  event: AttendanceEventView;
  replayed: boolean;
}

function includeEmployee(
  permissions: ReturnType<typeof permissionsForRole>,
  query: AttendanceDayListQueryDto,
): boolean {
  return query.include_employee === 'true' &&
    permissions.includes(PERMISSIONS.attendanceReadTenant) &&
    permissions.includes(PERMISSIONS.employeeManage);
}

function toEventView(event: AttendanceEvent, includeLocation: boolean): AttendanceEventView {
  return {
    id: event.id,
    employee_id: event.employeeId,
    type: event.type,
    occurred_at: event.occurredAt.toISOString(),
    source: event.source,
    latitude: includeLocation && event.latitude !== null ? Number(event.latitude) : null,
    longitude: includeLocation && event.longitude !== null ? Number(event.longitude) : null,
    accuracy_m: includeLocation && event.accuracyM !== null ? Number(event.accuracyM) : null,
    work_location_id: event.workLocationId,
    created_at: event.createdAt.toISOString(),
  };
}

function toDayView(day: AttendanceDay): AttendanceDayView {
  return {
    id: day.id,
    employee_id: day.employeeId,
    work_date: day.workDate.toISOString().slice(0, 10),
    first_clock_in_at: day.firstClockInAt?.toISOString() ?? null,
    last_clock_out_at: day.lastClockOutAt?.toISOString() ?? null,
    is_late: day.isLate,
    late_minutes: day.lateMinutes,
  };
}

function encodeCursor(date: Date, id: string): string {
  return Buffer.from(`${date.toISOString()}|${id}`).toString('base64url');
}

function decodeCursor(cursor: string | undefined): { date: Date; id: string } | null {
  if (!cursor) {
    return null;
  }
  try {
    const [timestamp, id] = Buffer.from(cursor, 'base64url').toString().split('|');
    if (!timestamp || !id || !isUUID(id)) {
      return null;
    }
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : { date, id };
  } catch {
    return null;
  }
}

@Injectable()
export class AttService {
  constructor(
    private readonly repository: AttRepository,
    private readonly retention: AttendanceRetentionService,
  ) {}

  async countDashboardAttendance(tenantId: string, now: Date): Promise<{ present: number; late: number }> {
    const tenant = await this.repository.findTenant(tenantId);
    const workDate = zonedWorkDate(now, resolveTimezone(null, tenant?.defaultTimezone));
    // The daily projection has one row per tenant, employee, and work date.
    const counts = await this.repository.countCheckInsByLateness(tenantId, workDate);
    return {
      present: counts.reduce((total, row) => total + row._count._all, 0),
      late: counts.find((row) => row.isLate)?._count._all ?? 0,
    };
  }

  async clock(
    type: AttendanceEventType,
    principal: AuthPrincipal,
    dto: ClockDto,
    idempotencyKey: string | undefined,
  ): Promise<ClockResult> {
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw attErrors.badRequest('Idempotency-Key header is required (8-128 characters).');
    }

    const user = await this.repository.findUser(principal.sub);
    if (!user?.employeeId) {
      throw attErrors.employeeInvalid();
    }
    const employee = await this.repository.findEmployee(principal.tid, user.employeeId);
    if (!employee || employee.status === 'RESIGNED' || employee.status === 'INACTIVE') {
      throw attErrors.employeeInvalid();
    }
    if (!employee.workLocationId) {
      throw attErrors.configMissing();
    }
    const workLocation = await this.repository.findWorkLocation(
      principal.tid,
      employee.workLocationId,
    );
    const tenant = await this.repository.findTenant(principal.tid);
    if (!workLocation?.isActive || !tenant) {
      throw attErrors.configMissing();
    }

    const existing = await this.repository.findEventByKey(
      principal.tid,
      employee.id,
      idempotencyKey,
    );
    if (existing) {
      return { event: toEventView(existing, true), replayed: true };
    }

    const distance = haversineMeters(
      dto.latitude,
      dto.longitude,
      Number(workLocation.latitude),
      Number(workLocation.longitude),
    );
    if (distance > workLocation.gpsRadiusM) {
      throw attErrors.outOfRadius();
    }

    const accuracyThreshold =
      workLocation.gpsAccuracyThresholdM ?? tenant.defaultGpsAccuracyThresholdM;
    if (dto.accuracy_m > Number(accuracyThreshold)) {
      throw attErrors.lowAccuracy();
    }

    // D-056: the server clock is authoritative; client timestamps are not accepted.
    const occurredAt = new Date();
    const timezone = resolveTimezone(workLocation.timezone, tenant.defaultTimezone);
    // AC-ATT-014: work-location overrides take precedence; NULL falls back to
    // the tenant default (D-006).
    const scheduleStart = workLocation.workStartTime ?? tenant.defaultWorkStartTime;
    const graceMinutes = workLocation.lateGraceMinutes ?? tenant.defaultLateGraceMinutes;
    const scheduleStartMinutes = scheduleStart.getUTCHours() * 60 + scheduleStart.getUTCMinutes();
    const lateMinutes =
      type === 'IN'
        ? Math.max(
            0,
            minutesOfDay(occurredAt, timezone) - (scheduleStartMinutes + graceMinutes),
          )
        : 0;
    const workDate = zonedWorkDate(occurredAt, timezone);

    try {
      const event = await this.repository.recordEvent(
        {
          tenantId: principal.tid,
          employeeId: employee.id,
          type,
          occurredAt,
          source: 'GPS',
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracyM: dto.accuracy_m,
          workLocationId: workLocation.id,
          idempotencyKey,
        },
        { workDate, occurredAt, type, lateMinutes },
      );
      await this.retention.maybePurge();
      return { event: toEventView(event, true), replayed: false };
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        const replay = await this.repository.findEventByKey(
          principal.tid,
          employee.id,
          idempotencyKey,
        );
        if (replay) {
          return { event: toEventView(replay, true), replayed: true };
        }
      }
      throw error;
    }
  }

  async listEvents(
    principal: AuthPrincipal,
    query: AttendanceEventListQueryDto,
  ): Promise<{
    data: AttendanceEventView[];
    pagination: { next_cursor: string | null; has_more: boolean };
  }> {
    const permissions = permissionsForRole(principal.role);
    const canReadTenant = permissions.includes(PERMISSIONS.attendanceReadTenant);

    if (query.employee_id && !canReadTenant) {
      throw attErrors.forbidden();
    }
    let employeeId = query.employee_id;
    let ownEmployeeId: string | null = null;
    if (!canReadTenant) {
      const user = await this.repository.findUser(principal.sub);
      ownEmployeeId = user?.employeeId ?? null;
      if (!ownEmployeeId) {
        throw attErrors.employeeInvalid();
      }
      employeeId = ownEmployeeId;
    }

    const where: Prisma.AttendanceEventWhereInput = employeeId ? { employeeId } : {};
    if (query.type) {
      where.type = query.type;
    }
    if (query.from || query.to) {
      where.occurredAt = {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(new Date(query.to).getTime() + 86_399_999) : undefined,
      };
    }

    const limit = query.limit ?? 20;
    const cursor = decodeCursor(query.cursor);
    if (query.cursor && !cursor) {
      throw attErrors.badRequest('Malformed cursor.');
    }

    const rows = await this.repository.listEvents(
      principal.tid,
      where,
      limit + 1,
      cursor ? { occurredAt: cursor.date, id: cursor.id } : undefined,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return {
      data: await this.withEmployeeIdentities(
        principal.tid,
        page.map((event) =>
          toEventView(event, ownEmployeeId !== null && event.employeeId === ownEmployeeId),
        ),
        includeEmployee(permissions, query),
      ),
      pagination: {
        next_cursor: hasMore && last ? encodeCursor(last.occurredAt, last.id) : null,
        has_more: hasMore,
      },
    };
  }

  async listDays(
    principal: AuthPrincipal,
    query: AttendanceDayListQueryDto,
  ): Promise<{
    data: AttendanceDayView[];
    pagination: { next_cursor: string | null; has_more: boolean };
  }> {
    const permissions = permissionsForRole(principal.role);
    const canReadTenant = permissions.includes(PERMISSIONS.attendanceReadTenant);

    if (query.employee_id && !canReadTenant) {
      throw attErrors.forbidden();
    }
    let employeeId = query.employee_id;
    if (!canReadTenant) {
      const user = await this.repository.findUser(principal.sub);
      if (!user?.employeeId) {
        throw attErrors.employeeInvalid();
      }
      employeeId = user.employeeId;
    }

    const where: Prisma.AttendanceDayWhereInput = employeeId ? { employeeId } : {};
    if (query.from || query.to) {
      where.workDate = {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      };
    }

    const limit = query.limit ?? 20;
    const cursor = decodeCursor(query.cursor);
    if (query.cursor && !cursor) {
      throw attErrors.badRequest('Malformed cursor.');
    }

    const rows = await this.repository.listDays(
      principal.tid,
      where,
      limit + 1,
      cursor ? { workDate: cursor.date, id: cursor.id } : undefined,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return {
      data: await this.withEmployeeIdentities(
        principal.tid,
        page.map(toDayView),
        includeEmployee(permissions, query),
      ),
      pagination: {
        next_cursor: hasMore && last ? encodeCursor(last.workDate, last.id) : null,
        has_more: hasMore,
      },
    };
  }

  private async withEmployeeIdentities<T extends AttendanceEmployeeProjection & { employee_id: string }>(
    tenantId: string,
    page: T[],
    requested: boolean,
  ): Promise<T[]> {
    if (!requested || page.length === 0) {
      return page;
    }

    const employeeIds = [...new Set(page.map((row) => row.employee_id))];
    const employees = await this.repository.listEmployeeIdentities(tenantId, employeeIds);
    const identities = new Map(employees.map((employee) => [
      employee.id,
      { full_name: employee.fullName, employee_no: employee.employeeNo },
    ]));
    return page.map((row) => ({ ...row, employee: identities.get(row.employee_id) ?? null }));
  }
}
