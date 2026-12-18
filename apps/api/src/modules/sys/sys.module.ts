import { Module } from '@nestjs/common';
import { SysController } from './sys.controller';
import { SysService } from './sys.service';

/**
 * SYS: identity, users, roles/permissions, account provisioning
 * (POST /employees/{id}/account under user:provision), tenant settings, auth.
 */
@Module({
  controllers: [SysController],
  providers: [SysService],
  exports: [SysService],
})
export class SysModule {}
