import { Global, Injectable, Module } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantStore {
  tenantId: string;
  userId?: string;
  /** Explicit, documented exception for system jobs or pre-auth paths. */
  allowUnscopedReason?: string;
}

@Injectable()
export class TenantContext {
  private readonly storage = new AsyncLocalStorage<TenantStore>();

  run<T>(store: TenantStore, callback: () => T): T {
    return this.storage.run(store, callback);
  }

  /** Keeps the context active until the returned promise settles. */
  runAsync<T>(store: TenantStore, callback: () => Promise<T>): Promise<T> {
    return this.storage.run(store, async () => await callback());
  }

  get(): TenantStore | undefined {
    return this.storage.getStore();
  }

  requireTenantId(): string {
    const store = this.storage.getStore();
    if (!store?.tenantId) {
      throw new Error('Tenant context is missing');
    }
    return store.tenantId;
  }
}

@Global()
@Module({
  providers: [TenantContext],
  exports: [TenantContext],
})
export class TenantContextModule {}
