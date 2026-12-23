import { Module } from '@nestjs/common';
import { AuthModule } from '../sys/auth/auth.module';
import { WorkLocationController } from './work-location.controller';
import { WorkLocationService } from './work-location.service';

/**
 * ORG: organization reference data. Work-location identity and attendance
 * policy are split by permission (M-07).
 */
@Module({
  imports: [AuthModule],
  controllers: [WorkLocationController],
  providers: [WorkLocationService],
  exports: [WorkLocationService],
})
export class OrgModule {}
