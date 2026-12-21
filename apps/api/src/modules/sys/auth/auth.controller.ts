import { Body, Controller, Get, HttpCode, Post, UseFilters, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthExceptionFilter } from './auth.errors';
import { AuthGuard, AuthPrincipal } from './auth.guard';
import { AuthService, AuthTokens, PrincipalView } from './auth.service';
import { ClientIp } from './client-ip.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { IpThrottleGuard } from './ip-throttle.guard';
import { PasswordChangeRequiredGuard } from './password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from './permissions.guard';
import { CurrentPrincipal } from './principal.decorator';

@ApiTags('auth')
@Controller('auth')
@UseFilters(AuthExceptionFilter)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(IpThrottleGuard)
  login(@Body() dto: LoginDto, @ClientIp() ip: string): Promise<AuthTokens> {
    return this.auth.login(dto, ip);
  }

  @Post('refresh')
  @HttpCode(200)
  @UseGuards(IpThrottleGuard)
  refresh(@Body() dto: RefreshDto): Promise<AuthTokens> {
    return this.auth.refresh(dto);
  }

  @Post('change-password')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async changePassword(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.auth.changePassword(principal, dto);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(@CurrentPrincipal() principal: AuthPrincipal): Promise<void> {
    await this.auth.logout(principal);
  }

  @Get('me')
  @UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
  @RequirePermissions('employee:read:own')
  me(@CurrentPrincipal() principal: AuthPrincipal): Promise<PrincipalView> {
    return this.auth.me(principal);
  }
}
