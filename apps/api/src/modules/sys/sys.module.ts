import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CompanySettingsController } from './company-settings/company-settings.controller';
import { CompanySettingsService } from './company-settings/company-settings.service';
import { ProvisioningController } from './provisioning/provisioning.controller';
import { ProvisioningService } from './provisioning/provisioning.service';
import { SysController } from './sys.controller';
import { SysService } from './sys.service';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

/**
 * SYS: identity, users, roles/permissions, account provisioning
 * (POST /employees/{id}/account under user:provision), tenant settings, auth.
 */
@Module({
  imports: [AuthModule],
  controllers: [SysController, ProvisioningController, UsersController, CompanySettingsController],
  providers: [SysService, ProvisioningService, UsersService, CompanySettingsService],
  exports: [SysService],
})
export class SysModule {}
