import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantContext } from './tenant-context';

interface PrincipalRequest {
  principal?: { sub: string; tid: string };
}

/**
 * Runs the rest of the request inside the AsyncLocalStorage tenant context.
 * The observable is subscribed inside `run`, so async operations initiated by
 * the handler inherit the store.
 */
@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private readonly tenantContext: TenantContext) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = request.principal;
    if (!principal) {
      return next.handle();
    }

    return new Observable((subscriber) =>
      this.tenantContext.run({ tenantId: principal.tid, userId: principal.sub }, () =>
        next.handle().subscribe(subscriber),
      ),
    );
  }
}
