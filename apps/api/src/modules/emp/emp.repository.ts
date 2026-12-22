import { Injectable } from '@nestjs/common';
import { EmergencyContact, Employee, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type EmployeeWithUser = Employee & { user: { id: string } | null };

@Injectable()
export class EmpRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(tenantId: string, id: string): Promise<EmployeeWithUser | null> {
    return this.prisma.employee.findFirst({
      where: { tenantId, id },
      include: { user: { select: { id: true } } },
    });
  }

  findBasicById(
    tenantId: string,
    id: string,
  ): Promise<{ id: string; managerId: string | null } | null> {
    return this.prisma.employee.findFirst({
      where: { tenantId, id },
      select: { id: true, managerId: true },
    });
  }

  findByEmployeeNo(tenantId: string, employeeNo: string): Promise<Employee | null> {
    return this.prisma.employee.findFirst({ where: { tenantId, employeeNo } });
  }

  findByEmail(tenantId: string, email: string): Promise<Employee | null> {
    return this.prisma.employee.findFirst({ where: { tenantId, email } });
  }

  findUserEmployeeId(userId: string): Promise<string | null> {
    return this.prisma.user
      .findUnique({ where: { id: userId }, select: { employeeId: true } })
      .then((user) => user?.employeeId ?? null);
  }

  list(
    tenantId: string,
    where: Prisma.EmployeeWhereInput,
    take: number,
    cursor?: { createdAt: Date; id: string },
  ): Promise<EmployeeWithUser[]> {
    const cursorFilter: Prisma.EmployeeWhereInput = cursor
      ? {
          OR: [
            { createdAt: { lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { lt: cursor.id } },
          ],
        }
      : {};

    return this.prisma.employee.findMany({
      where: { AND: [{ tenantId }, where, cursorFilter] },
      include: { user: { select: { id: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  async departmentExists(tenantId: string, id: string): Promise<boolean> {
    return (await this.prisma.department.count({ where: { tenantId, id } })) > 0;
  }

  async positionExists(tenantId: string, id: string): Promise<boolean> {
    return (await this.prisma.position.count({ where: { tenantId, id } })) > 0;
  }

  async workLocationExists(tenantId: string, id: string): Promise<boolean> {
    return (await this.prisma.workLocation.count({ where: { tenantId, id } })) > 0;
  }

  async managerExists(tenantId: string, id: string): Promise<boolean> {
    return (await this.prisma.employee.count({ where: { tenantId, id } })) > 0;
  }

  listEmergencyContacts(tenantId: string, employeeId: string): Promise<EmergencyContact[]> {
    return this.prisma.emergencyContact.findMany({
      where: { tenantId, employeeId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  findEmergencyContact(
    tenantId: string,
    employeeId: string,
    contactId: string,
  ): Promise<EmergencyContact | null> {
    return this.prisma.emergencyContact.findFirst({
      where: { tenantId, employeeId, id: contactId },
    });
  }

  createEmergencyContact(
    tenantId: string,
    employeeId: string,
    data: Omit<Prisma.EmergencyContactUncheckedCreateInput, 'tenantId' | 'employeeId'>,
    actorUserId: string,
  ): Promise<EmergencyContact> {
    return this.prisma.$transaction(async (tx) => {
      // Serialize primary changes per employee so the partial unique index is
      // never raced by two concurrent transactions.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${employeeId}))`;
      if (data.isPrimary) {
        await tx.emergencyContact.updateMany({
          where: { tenantId, employeeId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const contact = await tx.emergencyContact.create({
        data: { tenantId, employeeId, ...data },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId,
          actorType: 'USER',
          action: 'employee.emergency_contact.created',
          entityType: 'emergency_contact',
          entityId: contact.id,
          metadata: { employee_id: employeeId },
        },
      });
      return contact;
    });
  }

  updateEmergencyContact(
    tenantId: string,
    employeeId: string,
    contactId: string,
    data: Prisma.EmergencyContactUpdateInput,
    actorUserId: string,
  ): Promise<EmergencyContact> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${employeeId}))`;
      if (data.isPrimary === true) {
        await tx.emergencyContact.updateMany({
          where: { tenantId, employeeId, isPrimary: true, id: { not: contactId } },
          data: { isPrimary: false },
        });
      }
      const contact = await tx.emergencyContact.update({ where: { id: contactId }, data });
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId,
          actorType: 'USER',
          action: 'employee.emergency_contact.updated',
          entityType: 'emergency_contact',
          entityId: contactId,
          metadata: { employee_id: employeeId },
        },
      });
      return contact;
    });
  }

  async deleteEmergencyContact(
    tenantId: string,
    employeeId: string,
    contactId: string,
    actorUserId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.emergencyContact.delete({ where: { id: contactId } });
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId,
          actorType: 'USER',
          action: 'employee.emergency_contact.deleted',
          entityType: 'emergency_contact',
          entityId: contactId,
          metadata: { employee_id: employeeId },
        },
      });
    });
  }

  createWithAudit(
    data: Prisma.EmployeeUncheckedCreateInput,
    actorUserId: string,
  ): Promise<EmployeeWithUser> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data,
        include: { user: { select: { id: true } } },
      });
      await tx.auditLog.create({
        data: {
          tenantId: data.tenantId,
          actorUserId,
          actorType: 'USER',
          action: 'employee.created',
          entityType: 'employee',
          entityId: created.id,
        },
      });
      return created;
    });
  }

  updateWithAudit(
    tenantId: string,
    id: string,
    data: Prisma.EmployeeUncheckedUpdateInput,
    actorUserId: string,
    changedFields: string[],
  ): Promise<EmployeeWithUser> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { tenantId_id: { tenantId, id } },
        data,
        include: { user: { select: { id: true } } },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId,
          actorType: 'USER',
          action: 'employee.updated',
          entityType: 'employee',
          entityId: id,
          metadata: { fields: changedFields },
        },
      });
      return updated;
    });
  }
}
