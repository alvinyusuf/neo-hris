import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../sys/auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../sys/auth/password-change-required.guard';
import { PERMISSIONS } from '../sys/auth/permissions';
import { PermissionsGuard, RequirePermissions } from '../sys/auth/permissions.guard';
import { CurrentPrincipal } from '../sys/auth/principal.decorator';
import { AttService } from './att.service';
import { ClockDto } from './dto/clock.dto';
import {
  AttendanceDayListQueryDto,
  AttendanceEventListQueryDto,
} from './dto/attendance-list-query.dto';

interface HeaderResponse {
  setHeader(name: string, value: string): void;
}

@ApiTags('attendance')
@Controller('attendance')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class AttController {
  constructor(private readonly att: AttService) {}

  @Post('clock-in')
  @RequirePermissions(PERMISSIONS.attendanceClockSelf)
  async clockIn(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: ClockDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: HeaderResponse,
  ) {
    const result = await this.att.clock('IN', principal, dto, idempotencyKey);
    if (result.replayed) {
      response.setHeader('Idempotent-Replayed', 'true');
    }
    return result.event;
  }

  @Post('clock-out')
  @RequirePermissions(PERMISSIONS.attendanceClockSelf)
  async clockOut(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: ClockDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: HeaderResponse,
  ) {
    const result = await this.att.clock('OUT', principal, dto, idempotencyKey);
    if (result.replayed) {
      response.setHeader('Idempotent-Replayed', 'true');
    }
    return result.event;
  }

  @Get('events')
  @RequirePermissions(PERMISSIONS.attendanceReadSelf)
  listEvents(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: AttendanceEventListQueryDto,
  ) {
    return this.att.listEvents(principal, query);
  }

  @Get('days')
  @RequirePermissions(PERMISSIONS.attendanceReadSelf)
  listDays(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: AttendanceDayListQueryDto,
  ) {
    return this.att.listDays(principal, query);
  }
}
