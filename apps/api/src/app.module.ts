import { Module } from '@nestjs/common';
import { AttModule } from './modules/att/att.module';
import { EmpModule } from './modules/emp/emp.module';
import { LevModule } from './modules/lev/lev.module';
import { OrgModule } from './modules/org/org.module';
import { RptModule } from './modules/rpt/rpt.module';
import { SysModule } from './modules/sys/sys.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    SysModule,
    EmpModule,
    OrgModule,
    AttModule,
    LevModule,
    RptModule,
  ],
})
export class AppModule {}
