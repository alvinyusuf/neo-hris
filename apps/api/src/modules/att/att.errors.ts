import { HttpException } from '@nestjs/common';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

export type AttErrorCode =
  | 'BAD_REQUEST'
  | 'AUTH_FORBIDDEN'
  | 'NOT_FOUND'
  | 'ATT_EMPLOYEE_INVALID'
  | 'ATT_CONFIG_MISSING'
  | 'ATT_PERMISSION_DENIED'
  | 'ATT_OUT_OF_RADIUS'
  | 'ATT_LOW_ACCURACY'
  | 'ATT_IMMUTABLE';

export class AttHttpException extends HttpException {
  constructor(status: number, public readonly code: AttErrorCode, detail: string) {
    super({ type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code }, status);
  }
}

export const attErrors = {
  badRequest: (detail: string) => new AttHttpException(400, 'BAD_REQUEST', detail),
  forbidden: () => new AttHttpException(403, 'AUTH_FORBIDDEN', 'Not permitted.'),
  notFound: () => new AttHttpException(404, 'NOT_FOUND', 'Resource not found.'),
  employeeInvalid: () =>
    new AttHttpException(422, 'ATT_EMPLOYEE_INVALID', 'The employee is inactive or not the principal.'),
  configMissing: () =>
    new AttHttpException(422, 'ATT_CONFIG_MISSING', 'Work location or attendance configuration is missing.'),
  outOfRadius: () =>
    new AttHttpException(422, 'ATT_OUT_OF_RADIUS', 'The reported position is outside the work-location radius.'),
  lowAccuracy: () =>
    new AttHttpException(422, 'ATT_LOW_ACCURACY', 'GPS accuracy exceeds the quality gate; the radius is not expanded.'),
};
