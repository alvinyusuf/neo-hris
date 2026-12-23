import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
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
  LeaveBalanceQueryDto,
  LeaveCancelDto,
  LeaveDecisionDto,
  LeaveRequestCreateDto,
  LeaveRequestListQueryDto,
  LeaveTypeCreateDto,
  LeaveTypeUpdateDto,
} from './dto/leave.dto';
import { LevService } from './lev.service';

@ApiTags('leave')
@Controller('leave')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class LevController {
  constructor(private readonly lev: LevService) {}

  @Get('types')
  @RequireAnyPermissions(PERMISSIONS.leaveReadSelf, PERMISSIONS.leaveTypeManage)
  listTypes(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.lev.listTypes(principal);
  }

  @Post('types')
  @RequirePermissions(PERMISSIONS.leaveTypeManage)
  createType(@CurrentPrincipal() principal: AuthPrincipal, @Body() dto: LeaveTypeCreateDto) {
    return this.lev.createType(principal, dto);
  }

  @Patch('types/:id')
  @RequirePermissions(PERMISSIONS.leaveTypeManage)
  updateType(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: LeaveTypeUpdateDto,
  ) {
    return this.lev.updateType(principal, id, dto);
  }

  @Get('balances')
  @RequireAnyPermissions(PERMISSIONS.leaveBalanceReadSelf, PERMISSIONS.leaveBalanceReadTenant)
  listBalances(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: LeaveBalanceQueryDto,
  ) {
    return this.lev.listBalances(principal, query);
  }

  @Get('requests')
  @RequireAnyPermissions(
    PERMISSIONS.leaveReadSelf,
    PERMISSIONS.leaveReadTeam,
    PERMISSIONS.leaveReadTenant,
  )
  listRequests(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: LeaveRequestListQueryDto,
  ) {
    return this.lev.listRequests(principal, query);
  }

  @Post('requests')
  @RequirePermissions(PERMISSIONS.leaveCreateSelf)
  createRequest(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: LeaveRequestCreateDto,
  ) {
    return this.lev.createRequest(principal, dto);
  }

  @Get('requests/:id')
  @RequireAnyPermissions(
    PERMISSIONS.leaveReadSelf,
    PERMISSIONS.leaveReadTeam,
    PERMISSIONS.leaveReadTenant,
  )
  getRequest(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string) {
    return this.lev.getRequest(principal, id);
  }

  @Post('requests/:id/approve')
  @HttpCode(200)
  @RequireAnyPermissions(PERMISSIONS.leaveDecideTeam, PERMISSIONS.leaveDecideFallback)
  approve(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: LeaveDecisionDto,
  ) {
    return this.lev.approve(principal, id, dto);
  }

  @Post('requests/:id/reject')
  @HttpCode(200)
  @RequireAnyPermissions(PERMISSIONS.leaveDecideTeam, PERMISSIONS.leaveDecideFallback)
  reject(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: LeaveDecisionDto,
  ) {
    return this.lev.reject(principal, id, dto);
  }

  @Post('requests/:id/cancel')
  @HttpCode(200)
  @RequireAnyPermissions(PERMISSIONS.leaveCancelPendingSelf, PERMISSIONS.leaveCancelApproved)
  cancel(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: LeaveCancelDto,
  ) {
    return this.lev.cancel(principal, id, dto);
  }
}
