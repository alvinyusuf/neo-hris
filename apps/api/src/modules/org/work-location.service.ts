import { Injectable } from '@nestjs/common';
import { Prisma, WorkLocation } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../sys/audit/audit.service';
import { AuthPrincipal } from '../sys/auth/auth.guard';
import { PERMISSIONS, permissionsForRole } from '../sys/auth/permissions';
import {
  AttendancePolicyDto,
  WorkLocationCreateDto,
  WorkLocationUpdateDto,
} from './dto/work-location.dto';
import { orgErrors } from './org.errors';

export interface WorkLocationResponse {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  is_active: boolean;
  gps_radius_m: number;
  gps_accuracy_threshold_m: number | null;
  late_grace_minutes: number | null;
  work_start_time: string | null;
  work_end_time: string | null;
  working_days: number[];
  created_at: string;
  updated_at: string;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function parseTime(value: string): Date {
  const match = TIME_PATTERN.exec(value);
  if (!match) {
    throw orgErrors.validationFailed('Time must use HH:mm.');
  }
  return new Date(Date.UTC(1970, 0, 1, Number(match[1]), Number(match[2])));
}

function formatTime(value: Date | null): string | null {
  return value ? value.toISOString().slice(11, 16) : null;
}

function toResponse(location: WorkLocation): WorkLocationResponse {
  return {
    id: location.id,
    name: location.name,
    latitude: Number(location.latitude),
    longitude: Number(location.longitude),
    timezone: location.timezone,
    is_active: location.isActive,
    gps_radius_m: location.gpsRadiusM,
    gps_accuracy_threshold_m:
      location.gpsAccuracyThresholdM !== null ? Number(location.gpsAccuracyThresholdM) : null,
    late_grace_minutes: location.lateGraceMinutes,
    work_start_time: formatTime(location.workStartTime),
    work_end_time: formatTime(location.workEndTime),
    working_days: location.workingDays,
    created_at: location.createdAt.toISOString(),
    updated_at: location.updatedAt.toISOString(),
  };
}

function encodeCursor(location: WorkLocation): string {
  return Buffer.from(`${location.createdAt.toISOString()}|${location.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  try {
    const [timestamp, id] = Buffer.from(cursor, 'base64url').toString().split('|');
    if (!timestamp || !id || !isUUID(id)) {
      return null;
    }
    const createdAt = new Date(timestamp);
    return Number.isNaN(createdAt.getTime()) ? null : { createdAt, id };
  } catch {
    return null;
  }
}

@Injectable()
export class WorkLocationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: AuthPrincipal,
    cursor?: string,
    limit = 20,
  ): Promise<{
    data: WorkLocationResponse[];
    pagination: { next_cursor: string | null; has_more: boolean };
  }> {
    const decoded = cursor ? decodeCursor(cursor) : undefined;
    if (cursor && !decoded) {
      throw orgErrors.badRequest('Malformed cursor.');
    }

    const rows = await this.prisma.workLocation.findMany({
      where: {
        tenantId: principal.tid,
        ...(decoded
          ? {
              OR: [
                { createdAt: { lt: decoded.createdAt } },
                { createdAt: decoded.createdAt, id: { lt: decoded.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return {
      data: page.map(toResponse),
      pagination: {
        next_cursor: hasMore && last ? encodeCursor(last) : null,
        has_more: hasMore,
      },
    };
  }

  async detail(principal: AuthPrincipal, id: string): Promise<WorkLocationResponse> {
    if (!isUUID(id)) {
      throw orgErrors.badRequest('id must be a UUID.');
    }
    const location = await this.prisma.workLocation.findFirst({
      where: { tenantId: principal.tid, id },
    });
    if (!location) {
      throw orgErrors.notFound();
    }

    const permissions = permissionsForRole(principal.role);
    const canManage =
      permissions.includes(PERMISSIONS.workLocationManage) ||
      permissions.includes(PERMISSIONS.attendanceConfigManage) ||
      permissions.includes(PERMISSIONS.employeeManage);
    if (!canManage) {
      // ESS: an employee may read only their own assigned work location.
      const user = await this.prisma.user.findUnique({
        where: { id: principal.sub },
        select: { employeeId: true },
      });
      const employee = user?.employeeId
        ? await this.prisma.employee.findFirst({
            where: { tenantId: principal.tid, id: user.employeeId },
            select: { workLocationId: true },
          })
        : null;
      if (!employee?.workLocationId || employee.workLocationId !== id) {
        throw orgErrors.forbidden();
      }
    }

    return toResponse(location);
  }

  async create(
    principal: AuthPrincipal,
    dto: WorkLocationCreateDto,
  ): Promise<WorkLocationResponse> {
    if (!isValidTimezone(dto.timezone)) {
      throw orgErrors.validationFailed('timezone must be a valid IANA zone.');
    }
    const tenant = await this.prisma.tenant.findUnique({ where: { id: principal.tid } });
    if (!tenant) {
      throw orgErrors.notFound();
    }
    const name = dto.name.trim();
    if (
      await this.prisma.workLocation.findFirst({
        where: { tenantId: principal.tid, name },
      })
    ) {
      throw orgErrors.conflict('Work-location name already exists in this tenant.');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.workLocation.create({
        data: {
          tenantId: principal.tid,
          name,
          latitude: dto.latitude,
          longitude: dto.longitude,
          timezone: dto.timezone,
          gpsRadiusM: tenant.defaultGpsRadiusM,
          workingDays: [],
        },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'work_location.created',
        entityType: 'work_location',
        entityId: row.id,
      });
      return row;
    });
    return toResponse(created);
  }

  async update(
    principal: AuthPrincipal,
    id: string,
    dto: WorkLocationUpdateDto,
  ): Promise<WorkLocationResponse> {
    const existing = await this.requireLocation(principal, id);
    const data: Prisma.WorkLocationUncheckedUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw orgErrors.validationFailed('name must be non-empty.');
      }
      const duplicate = await this.prisma.workLocation.findFirst({
        where: { tenantId: principal.tid, name, id: { not: existing.id } },
      });
      if (duplicate) {
        throw orgErrors.conflict('Work-location name already exists in this tenant.');
      }
      data.name = name;
    }
    if (dto.latitude !== undefined) data.latitude = dto.latitude;
    if (dto.longitude !== undefined) data.longitude = dto.longitude;
    if (dto.timezone !== undefined) {
      if (!isValidTimezone(dto.timezone)) {
        throw orgErrors.validationFailed('timezone must be a valid IANA zone.');
      }
      data.timezone = dto.timezone;
    }
    if (dto.is_active !== undefined) data.isActive = dto.is_active;

    if (Object.keys(data).length === 0) {
      throw orgErrors.validationFailed('At least one field is required.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.workLocation.update({ where: { tenantId_id: { tenantId: principal.tid, id: existing.id } }, data });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'work_location.updated',
        entityType: 'work_location',
        entityId: row.id,
      });
      return row;
    });
    return toResponse(updated);
  }

  async updatePolicy(
    principal: AuthPrincipal,
    id: string,
    dto: AttendancePolicyDto,
  ): Promise<WorkLocationResponse> {
    const existing = await this.requireLocation(principal, id);
    const data: Prisma.WorkLocationUncheckedUpdateInput = {};

    if (dto.gps_radius_m !== undefined) {
      if (dto.gps_radius_m === null) {
        throw orgErrors.validationFailed('gps_radius_m cannot be null.');
      }
      data.gpsRadiusM = dto.gps_radius_m;
    }
    if (dto.gps_accuracy_threshold_m !== undefined) {
      data.gpsAccuracyThresholdM = dto.gps_accuracy_threshold_m;
    }
    if (dto.late_grace_minutes !== undefined) {
      data.lateGraceMinutes = dto.late_grace_minutes;
    }
    if (dto.work_start_time !== undefined) {
      data.workStartTime = dto.work_start_time === null ? null : parseTime(dto.work_start_time);
    }
    if (dto.work_end_time !== undefined) {
      data.workEndTime = dto.work_end_time === null ? null : parseTime(dto.work_end_time);
    }
    if (dto.working_days !== undefined) {
      data.workingDays = dto.working_days;
    }

    if (Object.keys(data).length === 0) {
      throw orgErrors.validationFailed('At least one field is required.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.workLocation.update({ where: { tenantId_id: { tenantId: principal.tid, id: existing.id } }, data });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'work_location.policy_updated',
        entityType: 'work_location',
        entityId: row.id,
      });
      return row;
    });
    return toResponse(updated);
  }

  private async requireLocation(principal: AuthPrincipal, id: string): Promise<WorkLocation> {
    if (!isUUID(id)) {
      throw orgErrors.badRequest('id must be a UUID.');
    }
    const location = await this.prisma.workLocation.findFirst({
      where: { tenantId: principal.tid, id },
    });
    if (!location) {
      throw orgErrors.notFound();
    }
    return location;
  }
}
