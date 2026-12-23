import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { authErrors } from '../auth/auth.errors';
import { AuthPrincipal } from '../auth/auth.guard';
import { CompanySettingsUpdateDto } from './dto/company-settings.dto';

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
    throw authErrors.validationFailed('Time must use HH:mm.');
  }
  return new Date(Date.UTC(1970, 0, 1, Number(match[1]), Number(match[2])));
}

function formatTime(value: Date): string {
  return value.toISOString().slice(11, 16);
}

@Injectable()
export class CompanySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(principal: AuthPrincipal) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: principal.tid } });
    return this.toResponse(tenant);
  }

  async update(principal: AuthPrincipal, dto: CompanySettingsUpdateDto) {
    const data: Prisma.TenantUncheckedUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw authErrors.validationFailed('name must be non-empty.');
      }
      data.name = name;
    }
    if (dto.default_timezone !== undefined) {
      if (!isValidTimezone(dto.default_timezone)) {
        throw authErrors.validationFailed('default_timezone must be a valid IANA zone.');
      }
      data.defaultTimezone = dto.default_timezone;
    }
    if (dto.default_work_start_time !== undefined) {
      data.defaultWorkStartTime = parseTime(dto.default_work_start_time);
    }
    if (dto.default_work_end_time !== undefined) {
      data.defaultWorkEndTime = parseTime(dto.default_work_end_time);
    }
    if (dto.default_working_days !== undefined) {
      if (dto.default_working_days.some((day) => day < 1 || day > 7)) {
        throw authErrors.validationFailed('default_working_days uses ISO weekdays 1-7.');
      }
      data.defaultWorkingDays = dto.default_working_days;
    }
    if (dto.default_late_grace_minutes !== undefined) {
      data.defaultLateGraceMinutes = dto.default_late_grace_minutes;
    }
    if (dto.default_gps_accuracy_threshold_m !== undefined) {
      data.defaultGpsAccuracyThresholdM = dto.default_gps_accuracy_threshold_m;
    }
    if (dto.default_gps_radius_m !== undefined) {
      data.defaultGpsRadiusM = dto.default_gps_radius_m;
    }
    if (dto.annual_leave_entitlement_days !== undefined) {
      data.annualLeaveEntitlementDays = dto.annual_leave_entitlement_days;
    }

    if (Object.keys(data).length === 0) {
      throw authErrors.validationFailed('At least one field is required.');
    }

    const tenant = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.tenant.update({ where: { id: principal.tid }, data });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'company_settings.updated',
        entityType: 'tenant',
        entityId: principal.tid,
        metadata: { fields: Object.keys(data) },
      });
      return updated;
    });
    return this.toResponse(tenant);
  }

  private toResponse(tenant: {
    id: string;
    name: string;
    companyCode: string;
    defaultTimezone: string;
    defaultWorkStartTime: Date;
    defaultWorkEndTime: Date;
    defaultWorkingDays: number[];
    defaultLateGraceMinutes: number;
    defaultGpsAccuracyThresholdM: Prisma.Decimal;
    defaultGpsRadiusM: number;
    annualLeaveEntitlementDays: Prisma.Decimal;
  }) {
    return {
      id: tenant.id,
      name: tenant.name,
      company_code: tenant.companyCode,
      default_timezone: tenant.defaultTimezone,
      default_work_start_time: formatTime(tenant.defaultWorkStartTime),
      default_work_end_time: formatTime(tenant.defaultWorkEndTime),
      default_working_days: tenant.defaultWorkingDays,
      default_late_grace_minutes: tenant.defaultLateGraceMinutes,
      default_gps_accuracy_threshold_m: Number(tenant.defaultGpsAccuracyThresholdM),
      default_gps_radius_m: tenant.defaultGpsRadiusM,
      annual_leave_entitlement_days: Number(tenant.annualLeaveEntitlementDays),
    };
  }
}
