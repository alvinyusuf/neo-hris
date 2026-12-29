import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { authErrors } from './auth.errors';
import { AuthRepository } from './auth.repository';

export interface AuthPrincipal {
  sub: string;
  tid: string;
  sid: string;
  role: string;
  /** Resolved from the current user on each authenticated request. */
  mcp?: boolean;
}

export interface SessionPrincipal extends AuthPrincipal {
  sessionId: string;
}

export interface PrincipalRequest {
  headers: { authorization?: string };
  principal?: SessionPrincipal;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly sessions: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw authErrors.unauthenticated();
    }

    let claims: Pick<AuthPrincipal, 'sub' | 'tid' | 'sid'>;
    try {
      claims = await this.jwt.verifyAsync(header.slice(7));
    } catch (error) {
      if ((error as { name?: string }).name === 'TokenExpiredError') {
        throw authErrors.tokenExpired();
      }
      throw authErrors.unauthenticated();
    }

    if (!claims ||
        !isUUID(claims.sub, 'loose') ||
        !isUUID(claims.tid, 'loose') ||
        !isUUID(claims.sid, 'loose')) {
      throw authErrors.unauthenticated();
    }
    const session = await this.sessions.findLiveSessionIdentity(claims.sid, new Date());
    if (!session) {
      throw authErrors.sessionRevoked();
    }
    if (session.userId !== claims.sub ||
        session.tenantId !== claims.tid ||
        session.user.tenantId !== session.tenantId) {
      await this.sessions.revokeMismatchedFamily(session);
      throw authErrors.sessionRevoked();
    }
    if (session.user.status !== 'ACTIVE' || session.tenant.status !== 'ACTIVE') {
      throw authErrors.accountDisabled();
    }

    request.principal = {
      sub: session.userId,
      tid: session.tenantId,
      sid: session.familyId,
      sessionId: session.id,
      role: session.user.role,
      mcp: session.user.mustChangePassword,
    };
    return true;
  }
}
