import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import { Session, User } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuthAttemptService } from './auth-attempt.service';
import {
  ABSOLUTE_SESSION_TTL_DAYS,
  ACCESS_TOKEN_TTL_SECONDS,
  ARGON2_OPTIONS,
  REFRESH_GRACE_SECONDS,
  REFRESH_TOKEN_TTL_DAYS,
} from './auth.constants';
import { authErrors } from './auth.errors';
import { AuthPrincipal } from './auth.guard';
import { AuthRepository, SessionWithRelations } from './auth.repository';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { isValidCompanyCode, normalizeCompanyCode, normalizeEmail } from './identity';
import { IpThrottleService } from './ip-throttle.service';
import { permissionsForRole } from './permissions';

export interface AuthTokens {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token?: string;
  must_change_password?: boolean;
}

export interface PrincipalView {
  user_id: string;
  tenant_id: string;
  role: string;
  permissions: string[];
  employee: { id: string; employee_no: string; full_name: string } | null;
  must_change_password: boolean;
}

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
    private readonly attempts: AuthAttemptService,
    private readonly ipThrottle: IpThrottleService,
  ) {}

  async login(dto: LoginDto, ip = 'unknown'): Promise<AuthTokens> {
    if (!dto.company_code || !dto.company_code.trim()) {
      throw authErrors.companyCodeRequired();
    }
    const companyCode = normalizeCompanyCode(dto.company_code);
    if (!isValidCompanyCode(companyCode)) {
      throw authErrors.badCompanyCode();
    }

    if (!dto.email || !dto.email.trim()) {
      throw authErrors.validationFailed('email is required.');
    }
    const email = normalizeEmail(dto.email);
    if (!email) {
      throw authErrors.validationFailed('email is malformed.');
    }
    if (!dto.password) {
      throw authErrors.validationFailed('password is required.');
    }

    const tenant = await this.repository.findTenantByCompanyCode(companyCode);
    const user = tenant
      ? await this.repository.findUserByTenantAndEmail(tenant.id, email)
      : null;

    // Keyed by the submitted identity, not by a resolved account, so the 429
    // response is uniform for known and unknown identities. The durable ledger
    // fails closed if PostgreSQL is unavailable.
    const identity = JSON.stringify([companyCode, email]);
    const attempt = await this.attempts.begin(identity, tenant?.id ?? null);

    // Always perform one Argon2 verification to keep the timing shape uniform.
    const passwordHash = user?.passwordHash ?? (await this.getDummyHash());
    const passwordValid = await argon2Verify(passwordHash, dto.password);
    if (!passwordValid) {
      await this.attempts.recordFailure(attempt);
      await this.ipThrottle.recordFailure(ip);
      throw authErrors.invalidCredentials();
    }
    await this.attempts.recordSuccess(attempt);

    // Credentials are verified first; only then is account/tenant state exposed.
    if (!tenant || !user || tenant.status !== 'ACTIVE' || user.status !== 'ACTIVE') {
      throw authErrors.accountDisabled();
    }

    const refreshToken = this.issueRefreshToken();
    const familyId = randomUUID();
    const now = new Date();
    await this.repository.createSession({
      tenantId: tenant.id,
      userId: user.id,
      refreshTokenHash: this.hashToken(refreshToken),
      familyId,
      expiresAt: this.addDays(now, REFRESH_TOKEN_TTL_DAYS),
      absoluteExpiresAt: this.addDays(now, ABSOLUTE_SESSION_TTL_DAYS),
    });

    return {
      access_token: await this.signAccessToken(user, familyId),
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
      must_change_password: user.mustChangePassword,
    };
  }

  async refresh(dto: RefreshDto): Promise<AuthTokens> {
    if (!dto.refresh_token) {
      throw authErrors.unauthenticated();
    }
    const session = await this.repository.findSessionByRefreshHash(
      this.hashToken(dto.refresh_token),
    );
    if (!session) {
      throw authErrors.unauthenticated();
    }

    const now = new Date();
    if (session.revokedAt || session.absoluteExpiresAt <= now) {
      await this.repository.revokeFamily(session.familyId);
      throw authErrors.sessionRevoked();
    }

    if (session.rotatedAt) {
      return this.resolveRotated(
        {
          rotatedAt: session.rotatedAt,
          replacedBySessionId: session.replacedBySessionId,
          familyId: session.familyId,
          user: session.user,
        },
        now,
      );
    }

    if (session.tenant.status !== 'ACTIVE' || session.user.status !== 'ACTIVE') {
      await this.repository.revokeFamily(session.familyId);
      throw authErrors.sessionRevoked();
    }

    const refreshToken = this.issueRefreshToken();
    const result = await this.repository.rotateSession(session.id, {
      tenantId: session.tenantId,
      userId: session.userId,
      refreshTokenHash: this.hashToken(refreshToken),
      familyId: session.familyId,
      expiresAt: this.addDays(now, REFRESH_TOKEN_TTL_DAYS),
      absoluteExpiresAt: session.absoluteExpiresAt,
    });

    if (!result.rotated || !result.successor) {
      // A concurrent refresh won the rotation. Resolve from the stored state.
      const current = await this.repository.findSessionById(session.id);
      if (current?.rotatedAt) {
        return this.resolveRotated(
          {
            rotatedAt: current.rotatedAt,
            replacedBySessionId: current.replacedBySessionId,
            familyId: current.familyId,
            user: session.user,
          },
          new Date(),
        );
      }
      throw authErrors.sessionRevoked();
    }

    return {
      access_token: await this.signAccessToken(session.user, session.familyId),
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
    };
  }

  async changePassword(principal: AuthPrincipal, dto: ChangePasswordDto): Promise<void> {
    if (!dto.current_password || !dto.new_password) {
      throw authErrors.validationFailed('current_password and new_password are required.');
    }

    const user = await this.repository.findUserById(principal.sub);
    if (!user) {
      throw authErrors.unauthenticated();
    }

    const currentValid = await argon2Verify(user.passwordHash, dto.current_password);
    if (!currentValid) {
      throw authErrors.invalidCredentials();
    }
    if (dto.new_password.length < 12 || dto.new_password === dto.current_password) {
      throw authErrors.passwordPolicy();
    }

    const passwordHash = await argon2Hash(dto.new_password, ARGON2_OPTIONS);
    await this.repository.changePassword(user.id, passwordHash, principal.sid);
  }

  async logout(principal: AuthPrincipal): Promise<void> {
    await this.repository.revokeFamily(principal.sid);
  }

  async me(principal: AuthPrincipal): Promise<PrincipalView> {
    const user = await this.repository.findUserById(principal.sub);
    if (!user) {
      throw authErrors.unauthenticated();
    }
    return {
      user_id: user.id,
      tenant_id: user.tenantId,
      role: user.role,
      permissions: permissionsForRole(user.role),
      employee: user.employee
        ? {
            id: user.employee.id,
            employee_no: user.employee.employeeNo,
            full_name: user.employee.fullName,
          }
        : null,
      must_change_password: user.mustChangePassword,
    };
  }

  private async resolveRotated(
    session: Pick<SessionWithRelations, 'rotatedAt' | 'replacedBySessionId' | 'familyId' | 'user'>,
    now: Date,
  ): Promise<AuthTokens> {
    const elapsedSeconds = (now.getTime() - (session.rotatedAt?.getTime() ?? 0)) / 1000;
    if (elapsedSeconds <= REFRESH_GRACE_SECONDS && session.replacedBySessionId) {
      const successor = await this.repository.findSessionById(session.replacedBySessionId);
      if (!successor || successor.revokedAt || successor.absoluteExpiresAt <= now) {
        throw authErrors.sessionRevoked();
      }

      // Recovery: chain one more rotation from the active family row so a
      // retrying client receives a usable refresh token. Reuse detection
      // outside the grace window is unchanged.
      const active = await this.repository.findActiveSessionByFamily(session.familyId);
      if (active && active.absoluteExpiresAt > now) {
        const refreshToken = this.issueRefreshToken();
        const result = await this.repository.rotateSession(active.id, {
          tenantId: active.tenantId,
          userId: active.userId,
          refreshTokenHash: this.hashToken(refreshToken),
          familyId: active.familyId,
          expiresAt: this.addDays(now, REFRESH_TOKEN_TTL_DAYS),
          absoluteExpiresAt: active.absoluteExpiresAt,
        });
        if (result.rotated) {
          return {
            access_token: await this.signAccessToken(session.user, session.familyId),
            token_type: 'Bearer',
            expires_in: ACCESS_TOKEN_TTL_SECONDS,
            refresh_token: refreshToken,
          };
        }
      }

      // Extremely tight race: hand back a short-lived access token; the next
      // refresh still resolves through the grace chain.
      return {
        access_token: await this.signAccessToken(session.user, session.familyId),
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
      };
    }

    await this.repository.revokeFamily(session.familyId);
    throw authErrors.tokenReused();
  }

  private signAccessToken(
    user: Pick<User, 'id' | 'tenantId' | 'role' | 'mustChangePassword'>,
    familyId: string,
  ): Promise<string> {
    return this.jwt.signAsync({
      sub: user.id,
      tid: user.tenantId,
      sid: familyId,
      role: user.role,
      ...(user.mustChangePassword ? { mcp: true } : {}),
    });
  }

  private issueRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private addDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * 86_400_000);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= argon2Hash('dummy-password-not-used', ARGON2_OPTIONS);
    return this.dummyHash;
  }
}

/** Kept for repository typing clarity. */
export type AuthSession = Session;
