import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TenantContextInterceptor } from './common/tenant/tenant-context.interceptor';
import { TenantContextModule } from './common/tenant/tenant-context';
import { AttModule } from './modules/att/att.module';
import { EmpModule } from './modules/emp/emp.module';
import { LevModule } from './modules/lev/lev.module';
import { OrgModule } from './modules/org/org.module';
import { RptModule } from './modules/rpt/rpt.module';
import { AuditModule } from './modules/sys/audit/audit.module';
import { SysModule } from './modules/sys/sys.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    TenantContextModule,
    AuditModule,
    HealthModule,
    SysModule,
    EmpModule,
    OrgModule,
    AttModule,
    LevModule,
    RptModule,
  ],
  providers: [{ provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }],
})
export class AppModule {}
