import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';

interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

export type EmpErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'AUTH_FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMP_DUPLICATE_EMPLOYEE_NO'
  | 'EMP_DUPLICATE_EMAIL'
  | 'EMP_INVALID_STATUS_TRANSITION'
  | 'EMP_INVALID_REFERENCE'
  | 'EMP_MANAGER_SELF'
  | 'EMP_MANAGER_CYCLE';

export class EmpHttpException extends HttpException {
  constructor(status: number, public readonly code: EmpErrorCode, detail: string) {
    super({ type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code }, status);
  }
}

export const empErrors = {
  badRequest: (detail: string) => new EmpHttpException(400, 'BAD_REQUEST', detail),
  validationFailed: (detail: string) => new EmpHttpException(422, 'VALIDATION_FAILED', detail),
  notFound: () => new EmpHttpException(404, 'NOT_FOUND', 'Resource not found.'),
  forbidden: () => new EmpHttpException(403, 'AUTH_FORBIDDEN', 'Not permitted.'),
  duplicateEmployeeNo: () =>
    new EmpHttpException(409, 'EMP_DUPLICATE_EMPLOYEE_NO', 'employee_no already exists in this tenant.'),
  duplicateEmail: () =>
    new EmpHttpException(409, 'EMP_DUPLICATE_EMAIL', 'Work email already exists in this tenant.'),
  invalidTransition: () =>
    new EmpHttpException(409, 'EMP_INVALID_STATUS_TRANSITION', 'The status transition is not allowed.'),
  invalidReference: (detail: string) =>
    new EmpHttpException(422, 'EMP_INVALID_REFERENCE', detail),
  managerSelf: () => new EmpHttpException(422, 'EMP_MANAGER_SELF', 'An employee cannot be their own manager.'),
  managerCycle: () =>
    new EmpHttpException(422, 'EMP_MANAGER_CYCLE', 'The manager assignment would create a cycle.'),
};

@Catch(EmpHttpException)
export class EmpExceptionFilter implements ExceptionFilter {
  catch(exception: EmpHttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<JsonResponse>();
    response.status(exception.getStatus()).json(exception.getResponse());
  }
}
