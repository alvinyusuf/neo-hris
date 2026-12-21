import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { authErrors } from './auth.errors';

export interface AuthPrincipal {
  sub: string;
  tid: string;
  sid: string;
  role: string;
  /** True when the token is restricted to password-change/logout. */
  mcp?: boolean;
}

export interface PrincipalRequest {
  headers: { authorization?: string };
  principal?: AuthPrincipal;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw authErrors.unauthenticated();
    }

    try {
      request.principal = await this.jwt.verifyAsync<AuthPrincipal>(header.slice(7));
      return true;
    } catch (error) {
      if ((error as { name?: string }).name === 'TokenExpiredError') {
        throw authErrors.tokenExpired();
      }
      throw authErrors.unauthenticated();
    }
  }
}
