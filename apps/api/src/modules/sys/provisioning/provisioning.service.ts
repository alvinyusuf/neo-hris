import { HttpException, Injectable } from '@nestjs/common';
import { hash as argon2Hash } from '@node-rs/argon2';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ARGON2_OPTIONS } from '../auth/auth.constants';
import { AuthPrincipal } from '../auth/auth.guard';
import { normalizeEmail } from '../auth/identity';
import { ProvisionAccountDto } from './dto/provision-account.dto';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

function problem(status: number, code: string, detail: string): HttpException {
  return new HttpException(
    { type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code },
    status,
  );
}

export interface ProvisionedAccount {
  id: string;
  employee_id: string;
  email: string;
  role: string;
  must_change_password: boolean;
}

@Injectable()
export class ProvisioningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async provision(
    principal: AuthPrincipal,
    employeeId: string,
    dto: ProvisionAccountDto,
  ): Promise<ProvisionedAccount> {
    if (!isUUID(employeeId)) {
      throw problem(400, 'BAD_REQUEST', 'employee id must be a UUID.');
    }
    if (dto.role && dto.role !== 'EMPLOYEE') {
      throw problem(403, 'AUTH_FORBIDDEN', 'Only the EMPLOYEE role may be provisioned.');
    }

    const employee = await this.prisma.employee.findFirst({
      where: { tenantId: principal.tid, id: employeeId },
      include: { user: { select: { id: true } } },
    });
    if (!employee) {
      throw problem(404, 'NOT_FOUND', 'Employee not found.');
    }
    if (employee.user) {
      throw problem(409, 'EMP_USER_ALREADY_LINKED', 'Employee already has an account.');
    }

    const email = normalizeEmail(dto.email);
    if (!email) {
      throw problem(422, 'VALIDATION_FAILED', 'email is malformed.');
    }
    if (dto.temporary_password.length < 12) {
      throw problem(400, 'AUTH_PASSWORD_POLICY', 'The temporary password fails the policy.');
    }

    const existing = await this.prisma.user.findFirst({
      where: { tenantId: principal.tid, email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existing) {
      throw problem(409, 'USER_DUPLICATE_EMAIL', 'Login email already exists in this tenant.');
    }

    const passwordHash = await argon2Hash(dto.temporary_password, ARGON2_OPTIONS);
    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId: principal.tid,
          employeeId: employee.id,
          email,
          passwordHash,
          mustChangePassword: true,
          role: 'EMPLOYEE',
        },
      });
      await this.audit.record(tx, {
        tenantId: principal.tid,
        actorUserId: principal.sub,
        action: 'user.provisioned',
        entityType: 'user',
        entityId: user.id,
        metadata: { employee_id: employee.id, role: 'EMPLOYEE', outcome: 'created' },
      });
      return user;
    });

    return {
      id: created.id,
      employee_id: employee.id,
      email: created.email,
      role: created.role,
      must_change_password: true,
    };
  }
}
