import { Module } from '@nestjs/common';
import { AttModule } from '../att/att.module';
import { EmpModule } from '../emp/emp.module';
import { LevModule } from '../lev/lev.module';
import { AuthModule } from '../sys/auth/auth.module';
import { RptController } from './rpt.controller';
import { RptService } from './rpt.service';

@Module({
  imports: [AuthModule, EmpModule, AttModule, LevModule],
  controllers: [RptController],
  providers: [RptService],
})
export class RptModule {}
