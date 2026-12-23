import {
  Global,
  Inject,
  Injectable,
  Module,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { TenantContext, TenantContextModule } from '../common/tenant/tenant-context';
import { PrismaService } from './prisma.service';
import { tenantExtension } from './tenant.extension';

const PRISMA_BASE = 'PRISMA_BASE';

@Injectable()
class PrismaLifecycle implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(PRISMA_BASE) private readonly base: PrismaClient) {}

  async onModuleInit(): Promise<void> {
    await this.base.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.base.$disconnect();
  }
}

@Global()
@Module({
  imports: [TenantContextModule],
  providers: [
    { provide: PRISMA_BASE, useFactory: () => new PrismaClient() },
    {
      provide: PrismaService,
      inject: [PRISMA_BASE, TenantContext],
      useFactory: (base: PrismaClient, tenantContext: TenantContext) =>
        base.$extends(tenantExtension(tenantContext)) as unknown as PrismaService,
    },
    PrismaLifecycle,
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
