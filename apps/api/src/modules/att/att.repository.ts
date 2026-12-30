import { Injectable } from '@nestjs/common';
import {
  AttendanceDay,
  AttendanceEvent,
  AttendanceEventType,
  Employee,
  Prisma,
  Tenant,
  WorkLocation,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AttRepository {
  constructor(private readonly prisma: PrismaService) {}

  countCheckInsByLateness(tenantId: string, workDate: Date) {
    return this.prisma.attendanceDay.groupBy({
      by: ['isLate'],
      where: { tenantId, workDate, firstClockInAt: { not: null } },
      _count: { _all: true },
    });
  }

  findUser(userId: string): Promise<{ id: string; employeeId: string | null } | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, employeeId: true },
    });
  }

  findEmployee(tenantId: string, employeeId: string): Promise<Employee | null> {
    return this.prisma.employee.findFirst({ where: { tenantId, id: employeeId } });
  }

  listEmployeeIdentities(tenantId: string, employeeIds: string[]) {
    return this.prisma.employee.findMany({
      where: { tenantId, id: { in: employeeIds } },
      select: { id: true, fullName: true, employeeNo: true },
    });
  }

  findTenant(tenantId: string): Promise<Tenant | null> {
    return this.prisma.tenant.findUnique({ where: { id: tenantId } });
  }

  findWorkLocation(tenantId: string, workLocationId: string): Promise<WorkLocation | null> {
    return this.prisma.workLocation.findFirst({
      where: { tenantId, id: workLocationId },
    });
  }

  findEventByKey(
    tenantId: string,
    employeeId: string,
    idempotencyKey: string,
  ): Promise<AttendanceEvent | null> {
    return this.prisma.attendanceEvent.findFirst({
      where: { tenantId, employeeId, idempotencyKey },
    });
  }

  async recordEvent(
    event: Prisma.AttendanceEventUncheckedCreateInput,
    day: {
      workDate: Date;
      occurredAt: Date;
      type: AttendanceEventType;
      lateMinutes: number;
    },
  ): Promise<AttendanceEvent> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.attendanceEvent.create({ data: event });
      const existing = await tx.attendanceDay.findUnique({
        where: {
          tenantId_employeeId_workDate: {
            tenantId: event.tenantId,
            employeeId: event.employeeId,
            workDate: day.workDate,
          },
        },
      });

      if (!existing) {
        await tx.attendanceDay.create({
          data: {
            tenantId: event.tenantId,
            employeeId: event.employeeId,
            workDate: day.workDate,
            firstClockInAt: day.type === 'IN' ? day.occurredAt : null,
            lastClockOutAt: day.type === 'OUT' ? day.occurredAt : null,
            isLate: day.type === 'IN' && day.lateMinutes > 0,
            lateMinutes: day.type === 'IN' ? day.lateMinutes : 0,
          },
        });
      } else {
        const firstClockInAt =
          day.type === 'IN' &&
          (!existing.firstClockInAt || day.occurredAt < existing.firstClockInAt)
            ? day.occurredAt
            : existing.firstClockInAt;
        const lastClockOutAt =
          day.type === 'OUT' &&
          (!existing.lastClockOutAt || day.occurredAt > existing.lastClockOutAt)
            ? day.occurredAt
            : existing.lastClockOutAt;
        const isNewFirstIn =
          day.type === 'IN' &&
          (!existing.firstClockInAt || day.occurredAt < existing.firstClockInAt);

        await tx.attendanceDay.update({
          where: { id: existing.id },
          data: {
            firstClockInAt,
            lastClockOutAt,
            ...(isNewFirstIn
              ? { isLate: day.lateMinutes > 0, lateMinutes: day.lateMinutes }
              : {}),
          },
        });
      }

      return created;
    });
  }

  listEvents(
    tenantId: string,
    where: Prisma.AttendanceEventWhereInput,
    take: number,
    cursor?: { occurredAt: Date; id: string },
  ): Promise<AttendanceEvent[]> {
    const cursorFilter: Prisma.AttendanceEventWhereInput = cursor
      ? {
          OR: [
            { occurredAt: { lt: cursor.occurredAt } },
            { occurredAt: cursor.occurredAt, id: { lt: cursor.id } },
          ],
        }
      : {};
    return this.prisma.attendanceEvent.findMany({
      where: { AND: [{ tenantId }, where, cursorFilter] },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  listDays(
    tenantId: string,
    where: Prisma.AttendanceDayWhereInput,
    take: number,
    cursor?: { workDate: Date; id: string },
  ): Promise<AttendanceDay[]> {
    const cursorFilter: Prisma.AttendanceDayWhereInput = cursor
      ? {
          OR: [
            { workDate: { lt: cursor.workDate } },
            { workDate: cursor.workDate, id: { lt: cursor.id } },
          ],
        }
      : {};
    return this.prisma.attendanceDay.findMany({
      where: { AND: [{ tenantId }, where, cursorFilter] },
      orderBy: [{ workDate: 'desc' }, { id: 'desc' }],
      take,
    });
  }
}
