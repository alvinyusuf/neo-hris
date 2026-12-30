import { Injectable } from '@nestjs/common';
import { EmergencyContact, EmployeeStatus, Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { AuthPrincipal } from '../sys/auth/auth.guard';
import { permissionsForRole } from '../sys/auth/permissions';
import { EmergencyContactCreateDto } from './dto/emergency-contact-create.dto';
import { EmergencyContactUpdateDto } from './dto/emergency-contact-update.dto';
import { EmployeeCreateDto } from './dto/employee-create.dto';
import { EmployeeListQueryDto } from './dto/employee-list-query.dto';
import { EmployeeUpdateDto } from './dto/employee-update.dto';
import { empErrors } from './emp.errors';
import { EmpRepository, EmployeeWithUser } from './emp.repository';

const CREATE_STATUSES: EmployeeStatus[] = ['ACTIVE', 'PROBATION', 'CONTRACT'];
const DEACTIVATED_STATUSES: EmployeeStatus[] = ['RESIGNED', 'INACTIVE'];

interface EmployeeResponse {
  id: string;
  employee_no: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  address: string | null;
  department_id: string | null;
  position_id: string | null;
  work_location_id: string | null;
  manager_id: string | null;
  user_id: string | null;
  join_date: string;
  status: EmployeeStatus;
  deactivated_at: string | null;
  created_at: string;
  updated_at: string;
}

function toResponse(employee: EmployeeWithUser): EmployeeResponse {
  return {
    id: employee.id,
    employee_no: employee.employeeNo,
    full_name: employee.fullName,
    email: employee.email,
    phone: employee.phone,
    birth_date: employee.birthDate?.toISOString().slice(0, 10) ?? null,
    address: employee.address,
    department_id: employee.departmentId,
    position_id: employee.positionId,
    work_location_id: employee.workLocationId,
    manager_id: employee.managerId,
    user_id: employee.user?.id ?? null,
    join_date: employee.joinDate.toISOString().slice(0, 10),
    status: employee.status,
    deactivated_at: employee.deactivatedAt?.toISOString() ?? null,
    created_at: employee.createdAt.toISOString(),
    updated_at: employee.updatedAt.toISOString(),
  };
}

interface EmergencyContactResponse {
  id: string;
  employee_id: string;
  name: string;
  relationship: string | null;
  phone: string;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

function toEmergencyContactResponse(contact: EmergencyContact): EmergencyContactResponse {
  return {
    id: contact.id,
    employee_id: contact.employeeId,
    name: contact.name,
    relationship: contact.relationship,
    phone: contact.phone,
    is_primary: contact.isPrimary,
    created_at: contact.createdAt.toISOString(),
    updated_at: contact.updatedAt.toISOString(),
  };
}

function encodeCursor(employee: EmployeeWithUser): string {
  return Buffer.from(`${employee.createdAt.toISOString()}|${employee.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  try {
    const [timestamp, id] = Buffer.from(cursor, 'base64url').toString().split('|');
    if (!timestamp || !id) {
      return null;
    }
    const createdAt = new Date(timestamp);
    if (Number.isNaN(createdAt.getTime()) || !isUUID(id)) {
      return null;
    }
    return { createdAt, id };
  } catch {
    return null;
  }
}

@Injectable()
export class EmpService {
  constructor(private readonly repository: EmpRepository) {}

  countCurrentEmployees(tenantId: string): Promise<number> {
    return this.repository.countCurrentEmployees(tenantId);
  }

  async create(principal: AuthPrincipal, dto: EmployeeCreateDto): Promise<EmployeeResponse> {
    const employeeNo = dto.employee_no.trim();
    const fullName = dto.full_name.trim();
    if (!employeeNo || !fullName) {
      throw empErrors.validationFailed('employee_no and full_name are required.');
    }

    const status = dto.status ?? 'ACTIVE';
    if (!CREATE_STATUSES.includes(status)) {
      throw empErrors.validationFailed(
        'status at creation must be ACTIVE, PROBATION, or CONTRACT.',
      );
    }

    const birthDate = dto.birth_date ? new Date(dto.birth_date) : undefined;
    if (birthDate && birthDate.getTime() > Date.now()) {
      throw empErrors.validationFailed('birth_date cannot be in the future.');
    }

    await this.assertReferences(principal.tid, dto);
    if (await this.repository.findByEmployeeNo(principal.tid, employeeNo)) {
      throw empErrors.duplicateEmployeeNo();
    }
    if (dto.email && (await this.repository.findByEmail(principal.tid, dto.email))) {
      throw empErrors.duplicateEmail();
    }

    const created = await this.repository.createWithAudit(
      {
        tenantId: principal.tid,
        employeeNo,
        fullName,
        joinDate: new Date(dto.join_date),
        status,
        email: dto.email,
        phone: dto.phone,
        birthDate,
        address: dto.address,
        departmentId: dto.department_id,
        positionId: dto.position_id,
        workLocationId: dto.work_location_id,
        managerId: dto.manager_id,
      },
      principal.sub,
    );
    return toResponse(created);
  }

  async list(
    principal: AuthPrincipal,
    query: EmployeeListQueryDto,
  ): Promise<{
    data: EmployeeResponse[];
    pagination: { next_cursor: string | null; has_more: boolean };
  }> {
    const where: Prisma.EmployeeWhereInput = {};
    if (!permissionsForRole(principal.role).includes('employee:manage')) {
      const ownId = await this.repository.findUserEmployeeId(principal.sub);
      if (!ownId) {
        return { data: [], pagination: { next_cursor: null, has_more: false } };
      }
      where.id = ownId;
    }

    if (query.status) {
      where.status = query.status;
    }
    if (query.department_id) {
      where.departmentId = query.department_id;
    }
    if (query.search) {
      where.OR = [
        { employeeNo: { contains: query.search, mode: 'insensitive' } },
        { fullName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const limit = query.limit ?? 20;
    let cursor: { createdAt: Date; id: string } | undefined;
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      if (!decoded) {
        throw empErrors.badRequest('Malformed cursor.');
      }
      cursor = decoded;
    }

    const rows = await this.repository.list(principal.tid, where, limit + 1, cursor);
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

  async detail(principal: AuthPrincipal, id: string): Promise<EmployeeResponse> {
    if (!isUUID(id)) {
      throw empErrors.badRequest('id must be a UUID.');
    }

    const employee = await this.repository.findById(principal.tid, id);
    if (!employee) {
      throw empErrors.notFound();
    }

    const permissions = permissionsForRole(principal.role);
    if (permissions.includes('employee:manage')) {
      return toResponse(employee);
    }

    const ownId = await this.repository.findUserEmployeeId(principal.sub);
    const isTeam =
      permissions.includes('employee:read:team') &&
      ownId !== null &&
      employee.managerId === ownId;
    const isOwn =
      permissions.includes('employee:read:own') && ownId !== null && employee.id === ownId;
    if (!isTeam && !isOwn) {
      throw empErrors.forbidden();
    }

    return toResponse(employee);
  }

  async update(
    principal: AuthPrincipal,
    id: string,
    dto: EmployeeUpdateDto,
  ): Promise<EmployeeResponse> {
    if (!isUUID(id)) {
      throw empErrors.badRequest('id must be a UUID.');
    }

    const existing = await this.repository.findById(principal.tid, id);
    if (!existing) {
      throw empErrors.notFound();
    }
    if (Object.values(dto).every((value) => value === undefined)) {
      throw empErrors.validationFailed('At least one field is required.');
    }

    const data: Prisma.EmployeeUncheckedUpdateInput = {};
    const changed: string[] = [];

    if (dto.full_name !== undefined) {
      if (dto.full_name === null || !dto.full_name.trim()) {
        throw empErrors.validationFailed('full_name must be a non-empty string.');
      }
      data.fullName = dto.full_name.trim();
      changed.push('full_name');
    }
    if (dto.email !== undefined) {
      if (dto.email && dto.email !== existing.email) {
        if (await this.repository.findByEmail(principal.tid, dto.email)) {
          throw empErrors.duplicateEmail();
        }
      }
      data.email = dto.email;
      changed.push('email');
    }
    if (dto.phone !== undefined) {
      data.phone = dto.phone;
      changed.push('phone');
    }
    if (dto.birth_date !== undefined) {
      const birthDate = dto.birth_date ? new Date(dto.birth_date) : null;
      if (birthDate && birthDate.getTime() > Date.now()) {
        throw empErrors.validationFailed('birth_date cannot be in the future.');
      }
      data.birthDate = birthDate;
      changed.push('birth_date');
    }
    if (dto.address !== undefined) {
      data.address = dto.address;
      changed.push('address');
    }
    if (dto.department_id !== undefined) {
      if (dto.department_id && !(await this.repository.departmentExists(principal.tid, dto.department_id))) {
        throw empErrors.invalidReference('department_id');
      }
      data.departmentId = dto.department_id;
      changed.push('department_id');
    }
    if (dto.position_id !== undefined) {
      if (dto.position_id && !(await this.repository.positionExists(principal.tid, dto.position_id))) {
        throw empErrors.invalidReference('position_id');
      }
      data.positionId = dto.position_id;
      changed.push('position_id');
    }
    if (dto.work_location_id !== undefined) {
      if (
        dto.work_location_id &&
        !(await this.repository.workLocationExists(principal.tid, dto.work_location_id))
      ) {
        throw empErrors.invalidReference('work_location_id');
      }
      data.workLocationId = dto.work_location_id;
      changed.push('work_location_id');
    }
    if (dto.manager_id !== undefined) {
      if (dto.manager_id) {
        await this.assertNoManagerCycle(principal.tid, existing.id, dto.manager_id);
      }
      data.managerId = dto.manager_id;
      changed.push('manager_id');
    }
    if (dto.status !== undefined && dto.status !== existing.status) {
      if (
        DEACTIVATED_STATUSES.includes(existing.status) &&
        !DEACTIVATED_STATUSES.includes(dto.status)
      ) {
        // Rehire/transition matrix is deferred (D-030, EMP-OQ-01).
        throw empErrors.invalidTransition();
      }
      data.status = dto.status;
      data.deactivatedAt = DEACTIVATED_STATUSES.includes(dto.status) ? new Date() : null;
      changed.push('status');
    }

    if (changed.length === 0) {
      return toResponse(existing);
    }

    const updated = await this.repository.updateWithAudit(
      principal.tid,
      id,
      data,
      principal.sub,
      changed,
    );
    return toResponse(updated);
  }

  async listEmergencyContacts(
    principal: AuthPrincipal,
    employeeId: string,
  ): Promise<EmergencyContactResponse[]> {
    await this.assertEmployeeAccess(principal, employeeId);
    const contacts = await this.repository.listEmergencyContacts(principal.tid, employeeId);
    return contacts.map(toEmergencyContactResponse);
  }

  async createEmergencyContact(
    principal: AuthPrincipal,
    employeeId: string,
    dto: EmergencyContactCreateDto,
  ): Promise<EmergencyContactResponse> {
    await this.assertEmployeeAccess(principal, employeeId);
    const contact = await this.repository.createEmergencyContact(
      principal.tid,
      employeeId,
      {
        name: dto.name.trim(),
        relationship: dto.relationship,
        phone: dto.phone.trim(),
        isPrimary: dto.is_primary ?? false,
      },
      principal.sub,
    );
    return toEmergencyContactResponse(contact);
  }

  async updateEmergencyContact(
    principal: AuthPrincipal,
    employeeId: string,
    contactId: string,
    dto: EmergencyContactUpdateDto,
  ): Promise<EmergencyContactResponse> {
    await this.assertEmployeeAccess(principal, employeeId);
    if (!isUUID(contactId)) {
      throw empErrors.badRequest('contact id must be a UUID.');
    }
    if (!(await this.repository.findEmergencyContact(principal.tid, employeeId, contactId))) {
      throw empErrors.notFound();
    }
    if (Object.values(dto).every((value) => value === undefined)) {
      throw empErrors.validationFailed('At least one field is required.');
    }

    const data: Prisma.EmergencyContactUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.relationship !== undefined) data.relationship = dto.relationship;
    if (dto.phone !== undefined) data.phone = dto.phone.trim();
    if (dto.is_primary !== undefined) data.isPrimary = dto.is_primary;

    const contact = await this.repository.updateEmergencyContact(
      principal.tid,
      employeeId,
      contactId,
      data,
      principal.sub,
    );
    return toEmergencyContactResponse(contact);
  }

  async deleteEmergencyContact(
    principal: AuthPrincipal,
    employeeId: string,
    contactId: string,
  ): Promise<void> {
    await this.assertEmployeeAccess(principal, employeeId);
    if (!isUUID(contactId)) {
      throw empErrors.badRequest('contact id must be a UUID.');
    }
    if (!(await this.repository.findEmergencyContact(principal.tid, employeeId, contactId))) {
      throw empErrors.notFound();
    }
    await this.repository.deleteEmergencyContact(
      principal.tid,
      employeeId,
      contactId,
      principal.sub,
    );
  }

  private async assertEmployeeAccess(
    principal: AuthPrincipal,
    employeeId: string,
  ): Promise<void> {
    if (!isUUID(employeeId)) {
      throw empErrors.badRequest('employee id must be a UUID.');
    }
    if (!(await this.repository.findById(principal.tid, employeeId))) {
      throw empErrors.notFound();
    }
    if (permissionsForRole(principal.role).includes('employee:manage')) {
      return;
    }
    const ownId = await this.repository.findUserEmployeeId(principal.sub);
    if (!ownId || ownId !== employeeId) {
      throw empErrors.forbidden();
    }
  }

  private async assertReferences(
    tenantId: string,
    dto: EmployeeCreateDto,
  ): Promise<void> {
    if (dto.department_id && !(await this.repository.departmentExists(tenantId, dto.department_id))) {
      throw empErrors.invalidReference('department_id');
    }
    if (dto.position_id && !(await this.repository.positionExists(tenantId, dto.position_id))) {
      throw empErrors.invalidReference('position_id');
    }
    if (
      dto.work_location_id &&
      !(await this.repository.workLocationExists(tenantId, dto.work_location_id))
    ) {
      throw empErrors.invalidReference('work_location_id');
    }
    if (dto.manager_id && !(await this.repository.managerExists(tenantId, dto.manager_id))) {
      throw empErrors.invalidReference('manager_id');
    }
  }

  private async assertNoManagerCycle(
    tenantId: string,
    employeeId: string,
    managerId: string,
  ): Promise<void> {
    if (managerId === employeeId) {
      throw empErrors.managerSelf();
    }
    if (!(await this.repository.managerExists(tenantId, managerId))) {
      throw empErrors.invalidReference('manager_id');
    }

    let cursor: string | null = managerId;
    for (let depth = 0; cursor && depth < 100; depth += 1) {
      if (cursor === employeeId) {
        throw empErrors.managerCycle();
      }
      const node = await this.repository.findBasicById(tenantId, cursor);
      cursor = node?.managerId ?? null;
    }
  }
}
