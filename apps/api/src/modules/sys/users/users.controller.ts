import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../auth/password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/permissions.guard';
import { CurrentPrincipal } from '../auth/principal.decorator';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post(':userId/password-reset')
  @HttpCode(204)
  @RequirePermissions('user:manage')
  async resetPassword(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('userId') userId: string,
    @Body() dto: ResetPasswordDto,
  ): Promise<void> {
    await this.users.resetPassword(principal, userId, dto);
  }
}
