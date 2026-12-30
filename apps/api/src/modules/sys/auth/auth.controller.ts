import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthExceptionFilter, authErrors } from './auth.errors';
import { AuthGuard, AuthPrincipal, SessionPrincipal } from './auth.guard';
import { AuthService, AuthTokens, PrincipalView } from './auth.service';
import {
  assertCsrf,
  clearWebCookies,
  CSRF_COOKIE,
  parseCookies,
  parseTransport,
  REFRESH_COOKIE,
  RequestLike,
  ResponseLike,
  TRANSPORT_HEADER,
  webCsrfCookie,
  webLoginCookies,
  webRefreshCookie,
} from './auth.transport';
import { ClientIp } from './client-ip.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { IpThrottleGuard } from './ip-throttle.guard';
import { PasswordChangeRequiredGuard } from './password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from './permissions.guard';
import { CurrentPrincipal } from './principal.decorator';

@ApiTags('auth')
@Controller('auth')
@UseFilters(AuthExceptionFilter)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(IpThrottleGuard)
  async login(
    @Body() dto: LoginDto,
    @ClientIp() ip: string,
    @Headers(TRANSPORT_HEADER) transportHeader: string | undefined,
    @Req() request: RequestLike,
    @Res({ passthrough: true }) response: ResponseLike,
  ): Promise<AuthTokens> {
    const transport = parseTransport(transportHeader);
    const result = await this.auth.login(dto, ip);
    if (transport !== 'web') {
      return result;
    }
    if (result.refresh_token) {
      response.setHeader('Set-Cookie', webLoginCookies(request, result.refresh_token));
    }
    const { refresh_token: _ignored, ...body } = result;
    return body;
  }

  @Post('refresh')
  @HttpCode(200)
  @UseGuards(IpThrottleGuard)
  async refresh(
    @Body() dto: RefreshDto,
    @Headers(TRANSPORT_HEADER) transportHeader: string | undefined,
    @Req() request: RequestLike,
    @Res({ passthrough: true }) response: ResponseLike,
  ): Promise<AuthTokens> {
    const transport = parseTransport(transportHeader);
    let refreshToken: string | undefined;
    let csrfValue: string | undefined;

    if (transport === 'web') {
      if (dto.refresh_token) {
        throw authErrors.badRequest('refresh_token must not be sent in the body for web transport.');
      }
      assertCsrf(request);
      const cookies = parseCookies(request);
      refreshToken = cookies[REFRESH_COOKIE];
      // Captured only after assertCsrf proved cookie == header; re-issued
      // unchanged below so the double-submit value never rotates (F1).
      csrfValue = cookies[CSRF_COOKIE];
      if (!refreshToken) {
        throw authErrors.unauthenticated();
      }
    } else {
      if (parseCookies(request)[REFRESH_COOKIE]) {
        throw authErrors.badRequest('The refresh cookie is not accepted for this transport.');
      }
      refreshToken = dto.refresh_token;
    }

    const { tokens, refreshExpiresAt } = await this.auth.refresh({ refresh_token: refreshToken });
    if (transport !== 'web') {
      return tokens;
    }
    // Defensive only: assertCsrf guarantees the cookie is present and equal
    // to the header on this path. No cookie is set on any failure path above
    // or inside auth.refresh (401/403/503 leave the client jar untouched).
    if (!csrfValue) {
      throw authErrors.forbidden();
    }
    response.setHeader('Set-Cookie', [
      webRefreshCookie(request, tokens.refresh_token, refreshExpiresAt),
      webCsrfCookie(request, csrfValue, refreshExpiresAt),
    ]);
    const { refresh_token: _ignored, ...body } = tokens;
    return body;
  }

  @Post('change-password')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async changePassword(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.auth.changePassword(principal, dto);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(
    @CurrentPrincipal() principal: SessionPrincipal,
    @Headers(TRANSPORT_HEADER) transportHeader: string | undefined,
    @Req() request: RequestLike,
    @Res({ passthrough: true }) response: ResponseLike,
  ): Promise<void> {
    const transport = parseTransport(transportHeader);
    if (transport === 'web') {
      assertCsrf(request);
    }
    // F2: clearing headers are sent only after revocation succeeds, so a
    // failed logout never strands a live session behind cleared cookies.
    await this.auth.logout(principal);
    if (transport === 'web') {
      response.setHeader('Set-Cookie', clearWebCookies(request));
    }
  }

  @Get('me')
  @UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
  @RequirePermissions('employee:read:own')
  me(@CurrentPrincipal() principal: AuthPrincipal): Promise<PrincipalView> {
    return this.auth.me(principal);
  }
}
