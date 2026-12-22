import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../auth/password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/permissions.guard';
import { CurrentPrincipal } from '../auth/principal.decorator';
import { CompanySettingsService } from './company-settings.service';
import { CompanySettingsUpdateDto } from './dto/company-settings.dto';

@ApiTags('company-settings')
@Controller('company-settings')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
@RequirePermissions('company_settings:manage')
export class CompanySettingsController {
  constructor(private readonly settings: CompanySettingsService) {}

  @Get()
  get(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.settings.get(principal);
  }

  @Patch()
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CompanySettingsUpdateDto,
  ) {
    return this.settings.update(principal, dto);
  }
}
