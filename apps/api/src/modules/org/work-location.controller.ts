import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../sys/auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../sys/auth/password-change-required.guard';
import {
  PermissionsGuard,
  RequireAnyPermissions,
  RequirePermissions,
} from '../sys/auth/permissions.guard';
import { PERMISSIONS } from '../sys/auth/permissions';
import { CurrentPrincipal } from '../sys/auth/principal.decorator';
import {
  AttendancePolicyDto,
  PaginationQueryDto,
  WorkLocationCreateDto,
  WorkLocationUpdateDto,
} from './dto/work-location.dto';
import { WorkLocationService } from './work-location.service';

@ApiTags('organization')
@Controller('work-locations')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class WorkLocationController {
  constructor(private readonly locations: WorkLocationService) {}

  @Get()
  @RequireAnyPermissions('work_location:manage', 'attendance_config:manage', 'employee:manage')
  list(@CurrentPrincipal() principal: AuthPrincipal, @Query() query: PaginationQueryDto) {
    return this.locations.list(principal, query.cursor, query.limit);
  }

  @Post()
  @RequirePermissions('work_location:manage')
  create(@CurrentPrincipal() principal: AuthPrincipal, @Body() dto: WorkLocationCreateDto) {
    return this.locations.create(principal, dto);
  }

  @Get(':id')
  @RequireAnyPermissions(
    PERMISSIONS.workLocationManage,
    PERMISSIONS.attendanceConfigManage,
    PERMISSIONS.employeeManage,
    PERMISSIONS.employeeReadOwn,
  )
  detail(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string) {
    return this.locations.detail(principal, id);
  }

  @Patch(':id')
  @RequirePermissions('work_location:manage')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: WorkLocationUpdateDto,
  ) {
    return this.locations.update(principal, id, dto);
  }

  @Patch(':id/attendance-policy')
  @RequirePermissions('attendance_config:manage')
  updatePolicy(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: AttendancePolicyDto,
  ) {
    return this.locations.updatePolicy(principal, id, dto);
  }
}
