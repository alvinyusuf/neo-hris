import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import { Session, User } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { AuthAttemptService } from './auth-attempt.service';
import {
  ABSOLUTE_SESSION_TTL_DAYS,
  ACCESS_TOKEN_TTL_SECONDS,
  ARGON2_OPTIONS,
  REFRESH_TOKEN_TTL_DAYS,
} from './auth.constants';
import { authErrors } from './auth.errors';
import { AuthPrincipal, SessionPrincipal } from './auth.guard';
import { AuthRepository } from './auth.repository';
import { AuditService } from '../audit/audit.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { isValidCompanyCode, normalizeCompanyCode, normalizeEmail } from './identity';
import { IpThrottleService } from './ip-throttle.service';
import { permissionsForRole } from './permissions';
import { decodeRefreshCredential, hashRefreshCredential } from './refresh-successor-key.service';

export interface AuthTokens {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token?: string;
  must_change_password?: boolean;
}

interface RefreshTokens {
  tokens: AuthTokens & { refresh_token: string };
  refreshExpiresAt: Date;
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
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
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
      // Finalize both security counters before the independent audit write.
      await this.ipThrottle.recordFailure(ip);
      await this.recordLoginFailure({
        requestId: attempt.attemptId,
        userId: user?.id ?? null,
        tenantId: tenant?.id ?? null,
        reason: 'invalid_credentials',
      });
      throw authErrors.invalidCredentials();
    }
    await this.attempts.recordSuccess(attempt);

    // Credentials are verified first; only then is account/tenant state exposed.
    if (!tenant || !user || tenant.status !== 'ACTIVE' || user.status !== 'ACTIVE') {
      await this.recordLoginFailure({
        requestId: attempt.attemptId,
        userId: user?.id ?? null,
        tenantId: tenant?.id ?? null,
        reason: 'account_disabled',
      });
      throw authErrors.accountDisabled();
    }

    const refreshToken = this.issueRefreshToken();
    const familyId = randomUUID();
    const now = new Date();
    await this.repository.createLoginSession({
      tenantId: tenant.id,
      userId: user.id,
      refreshTokenHash: hashRefreshCredential(refreshToken),
      familyId,
      expiresAt: this.addDays(now, REFRESH_TOKEN_TTL_DAYS),
      absoluteExpiresAt: this.addDays(now, ABSOLUTE_SESSION_TTL_DAYS),
    }, attempt.attemptId);

    return {
      access_token: await this.signAccessToken(user, familyId),
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
      must_change_password: user.mustChangePassword,
    };
  }

  async refresh(dto: RefreshDto): Promise<RefreshTokens> {
    if (!dto.refresh_token) throw authErrors.unauthenticated();
    const predecessor = decodeRefreshCredential(dto.refresh_token);
    if (!predecessor) throw authErrors.unauthenticated();

    const session = await this.repository.findSessionByRefreshHash(
      hashRefreshCredential(dto.refresh_token),
    );
    if (!session) {
      throw authErrors.unauthenticated();
    }

    const result = await this.repository.rotateRefreshSession(
      session,
      predecessor,
      (user, familyId) => this.signAccessToken(user, familyId),
    );
    if (result.outcome !== 'issued') {
      if (result.outcome === 'unavailable') throw authErrors.refreshUnavailable();
      if (result.outcome === 'reused') throw authErrors.tokenReused();
      throw authErrors.sessionRevoked();
    }

    return {
      refreshExpiresAt: result.refreshExpiresAt,
      tokens: {
        access_token: result.accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: result.refreshToken,
      },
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
    // `principal.tid`/`sid` are server-derived by AuthGuard from the verified
    // session (never client-supplied); `forced` is the pre-change flag so the
    // in-transaction audit row can record forced-change completion (KI-018).
    await this.repository.changePassword({
      tenantId: principal.tid,
      userId: user.id,
      passwordHash,
      currentFamilyId: principal.sid,
      forced: user.mustChangePassword,
      requestId: randomUUID(),
    });
  }

  async logout(principal: SessionPrincipal): Promise<void> {
    await this.repository.revokeFamily({
      familyId: principal.sid,
      tenantId: principal.tid,
      userId: principal.sub,
    }, principal.sessionId);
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

  private addDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * 86_400_000);
  }

  /**
   * `auth.login.failed` audit row (AUTH §9). Written without a surrounding
   * transaction because the attempt-ledger failure/success finalize already
   * ran as its own transaction; the audit row is independent and
   * secret-free (reason category only).
   */
  private async recordLoginFailure(input: {
    requestId: string;
    userId: string | null;
    tenantId: string | null;
    reason: 'invalid_credentials' | 'account_disabled';
  }): Promise<void> {
    await this.audit.record(this.prisma, {
      tenantId: input.tenantId,
      actorUserId: input.userId,
      actorType: 'USER',
      action: 'auth.login.failed',
      entityType: 'user',
      entityId: input.userId,
      requestId: input.requestId,
      metadata: { reason: input.reason },
    });
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= argon2Hash('dummy-password-not-used', ARGON2_OPTIONS);
    return this.dummyHash;
  }
}

/** Kept for repository typing clarity. */
export type AuthSession = Session;
