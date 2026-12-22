import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../sys/auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../sys/auth/password-change-required.guard';
import { PERMISSIONS } from '../sys/auth/permissions';
import { PermissionsGuard, RequirePermissions } from '../sys/auth/permissions.guard';
import { CurrentPrincipal } from '../sys/auth/principal.decorator';
import { HolidayCreateDto, HolidayListQueryDto } from './dto/leave.dto';
import { LevService } from './lev.service';

@ApiTags('leave')
@Controller('holidays')
@UseGuards(AuthGuard, PasswordChangeRequiredGuard)
export class HolidayController {
  constructor(private readonly lev: LevService) {}

  @Get()
  list(@CurrentPrincipal() principal: AuthPrincipal, @Query() query: HolidayListQueryDto) {
    return this.lev.listHolidays(principal, query);
  }

  @Post()
  @UseGuards(PermissionsGuard)
  @RequirePermissions(PERMISSIONS.holidayManage)
  create(@CurrentPrincipal() principal: AuthPrincipal, @Body() dto: HolidayCreateDto) {
    return this.lev.createHoliday(principal, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(PermissionsGuard)
  @RequirePermissions(PERMISSIONS.holidayManage)
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.lev.deleteHoliday(principal, id);
  }
}
