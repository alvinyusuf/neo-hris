import { Module } from '@nestjs/common';
import { AuthModule } from '../sys/auth/auth.module';
import { AttController } from './att.controller';
import { AttRepository } from './att.repository';
import { AttendanceRetentionService } from './att.retention';
import { AttService } from './att.service';

/**
 * ATT: GPS attendance events (append-only) and the derived daily summary.
 */
@Module({
  imports: [AuthModule],
  controllers: [AttController],
  providers: [AttService, AttRepository, AttendanceRetentionService],
  exports: [AttService],
})
export class AttModule {}
