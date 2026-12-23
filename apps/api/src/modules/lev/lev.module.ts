import { Module } from '@nestjs/common';
import { AuthModule } from '../sys/auth/auth.module';
import { HolidayController } from './holiday.controller';
import { LevController } from './lev.controller';
import { LevService } from './lev.service';

/**
 * LEV: leave types, balances, request lifecycle, and one-level approval.
 */
@Module({
  imports: [AuthModule],
  controllers: [LevController, HolidayController],
  providers: [LevService],
  exports: [LevService],
})
export class LevModule {}
