import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../sys/auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../sys/auth/password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from '../sys/auth/permissions.guard';
import { CurrentPrincipal } from '../sys/auth/principal.decorator';
import { EmergencyContactCreateDto } from './dto/emergency-contact-create.dto';
import { EmergencyContactUpdateDto } from './dto/emergency-contact-update.dto';
import { EmployeeCreateDto } from './dto/employee-create.dto';
import { EmployeeListQueryDto } from './dto/employee-list-query.dto';
import { EmployeeUpdateDto } from './dto/employee-update.dto';
import { EmpExceptionFilter } from './emp.errors';
import { EmpService } from './emp.service';

@ApiTags('employees')
@Controller('employees')
@UseFilters(EmpExceptionFilter)
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class EmpController {
  constructor(private readonly employees: EmpService) {}

  @Post()
  @RequirePermissions('employee:manage')
  create(@CurrentPrincipal() principal: AuthPrincipal, @Body() dto: EmployeeCreateDto) {
    return this.employees.create(principal, dto);
  }

  @Get()
  @RequirePermissions('employee:read:own')
  list(@CurrentPrincipal() principal: AuthPrincipal, @Query() query: EmployeeListQueryDto) {
    return this.employees.list(principal, query);
  }

  @Get(':id')
  @RequirePermissions('employee:read:own')
  detail(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string) {
    return this.employees.detail(principal, id);
  }

  @Get(':id/emergency-contacts')
  @RequirePermissions('employee:read:own')
  listEmergencyContacts(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
  ) {
    return this.employees.listEmergencyContacts(principal, id);
  }

  @Post(':id/emergency-contacts')
  @RequirePermissions('employee:read:own')
  createEmergencyContact(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: EmergencyContactCreateDto,
  ) {
    return this.employees.createEmergencyContact(principal, id, dto);
  }

  @Patch(':id/emergency-contacts/:contactId')
  @RequirePermissions('employee:read:own')
  updateEmergencyContact(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Param('contactId') contactId: string,
    @Body() dto: EmergencyContactUpdateDto,
  ) {
    return this.employees.updateEmergencyContact(principal, id, contactId, dto);
  }

  @Delete(':id/emergency-contacts/:contactId')
  @HttpCode(204)
  @RequirePermissions('employee:read:own')
  async deleteEmergencyContact(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Param('contactId') contactId: string,
  ): Promise<void> {
    await this.employees.deleteEmergencyContact(principal, id, contactId);
  }

  @Patch(':id')
  @RequirePermissions('employee:manage')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: EmployeeUpdateDto,
  ) {
    return this.employees.update(principal, id, dto);
  }
}
