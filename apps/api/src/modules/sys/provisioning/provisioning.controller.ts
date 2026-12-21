import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../auth/password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/permissions.guard';
import { CurrentPrincipal } from '../auth/principal.decorator';
import { ProvisionAccountDto } from './dto/provision-account.dto';
import { ProvisionedAccount, ProvisioningService } from './provisioning.service';

@ApiTags('employees')
@Controller('employees')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class ProvisioningController {
  constructor(private readonly provisioning: ProvisioningService) {}

  @Post(':id/account')
  @RequirePermissions('user:provision')
  provision(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Body() dto: ProvisionAccountDto,
  ): Promise<ProvisionedAccount> {
    return this.provisioning.provision(principal, id, dto);
  }
}
