import { HttpException } from '@nestjs/common';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

export class OrgHttpException extends HttpException {
  constructor(status: number, public readonly code: string, detail: string) {
    super({ type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code }, status);
  }
}

export const orgErrors = {
  badRequest: (detail: string) => new OrgHttpException(400, 'BAD_REQUEST', detail),
  forbidden: () => new OrgHttpException(403, 'AUTH_FORBIDDEN', 'Not permitted.'),
  notFound: () => new OrgHttpException(404, 'NOT_FOUND', 'Resource not found.'),
  conflict: (detail: string) => new OrgHttpException(409, 'CONFLICT', detail),
  validationFailed: (detail: string) => new OrgHttpException(422, 'VALIDATION_FAILED', detail),
};
