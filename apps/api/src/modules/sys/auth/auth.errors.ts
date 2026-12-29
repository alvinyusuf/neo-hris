import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';

interface JsonResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

export type AuthErrorCode =
  | 'COMPANY_CODE_REQUIRED'
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_ACCOUNT_DISABLED'
  | 'AUTH_PASSWORD_CHANGE_REQUIRED'
  | 'AUTH_UNAUTHENTICATED'
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_SESSION_REVOKED'
  | 'AUTH_TOKEN_REUSED'
  | 'AUTH_REFRESH_UNAVAILABLE'
  | 'AUTH_RATE_LIMITED'
  | 'AUTH_PASSWORD_POLICY'
  | 'AUTH_FORBIDDEN'
  | 'AUTH_ATTEMPT_IN_PROGRESS';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  503: 'Service Unavailable',
};

/**
 * RFC 9457-style problem response with the stable `code` extension used by the
 * API-CONTRACT registry. Only registered codes are used.
 */
export class AuthHttpException extends HttpException {
  constructor(
    status: number,
    public readonly code: AuthErrorCode,
    detail: string,
    public readonly retryAfter?: number,
  ) {
    super(
      {
        type: 'about:blank',
        title: TITLES[status] ?? 'Error',
        status,
        detail,
        code,
      },
      status,
    );
  }
}

export const authErrors = {
  companyCodeRequired: () =>
    new AuthHttpException(400, 'COMPANY_CODE_REQUIRED', 'company_code is required.'),
  badCompanyCode: () =>
    new AuthHttpException(400, 'BAD_REQUEST', 'company_code is malformed.'),
  badRequest: (detail: string) => new AuthHttpException(400, 'BAD_REQUEST', detail),
  validationFailed: (detail: string) => new AuthHttpException(422, 'VALIDATION_FAILED', detail),
  invalidCredentials: () =>
    new AuthHttpException(401, 'AUTH_INVALID_CREDENTIALS', 'Invalid credentials.'),
  accountDisabled: () =>
    new AuthHttpException(403, 'AUTH_ACCOUNT_DISABLED', 'The account or tenant is disabled.'),
  passwordChangeRequired: () =>
    new AuthHttpException(403, 'AUTH_PASSWORD_CHANGE_REQUIRED', 'A password change is required.'),
  unauthenticated: () =>
    new AuthHttpException(401, 'AUTH_UNAUTHENTICATED', 'Authentication is required.'),
  tokenExpired: () => new AuthHttpException(401, 'AUTH_TOKEN_EXPIRED', 'The access token expired.'),
  sessionRevoked: () =>
    new AuthHttpException(401, 'AUTH_SESSION_REVOKED', 'The session is no longer valid.'),
  tokenReused: () =>
    new AuthHttpException(401, 'AUTH_TOKEN_REUSED', 'Refresh-token reuse detected.'),
  refreshUnavailable: () =>
    new AuthHttpException(503, 'AUTH_REFRESH_UNAVAILABLE', 'Session refresh is temporarily unavailable.'),
  rateLimited: (retryAfter: number) =>
    new AuthHttpException(429, 'AUTH_RATE_LIMITED', 'Too many authentication attempts.', retryAfter),
  passwordPolicy: () =>
    new AuthHttpException(400, 'AUTH_PASSWORD_POLICY', 'The password does not satisfy the approved policy.'),
  forbidden: () => new AuthHttpException(403, 'AUTH_FORBIDDEN', 'Not permitted.'),
  attemptInProgress: () =>
    new AuthHttpException(409, 'AUTH_ATTEMPT_IN_PROGRESS', 'A duplicate active authentication attempt exists.'),
};

@Catch(AuthHttpException)
export class AuthExceptionFilter implements ExceptionFilter {
  catch(exception: AuthHttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<JsonResponse>();
    if (exception.retryAfter !== undefined) {
      response.setHeader('Retry-After', String(exception.retryAfter));
    }
    if (exception.code === 'AUTH_REFRESH_UNAVAILABLE') {
      response.setHeader('Content-Type', 'application/problem+json');
    }
    response.status(exception.getStatus()).json(exception.getResponse());
  }
}
