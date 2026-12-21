import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthPrincipal, PrincipalRequest } from './auth.guard';

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthPrincipal => {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    if (!request.principal) {
      throw new Error('CurrentPrincipal used without AuthGuard');
    }
    return request.principal;
  },
);
