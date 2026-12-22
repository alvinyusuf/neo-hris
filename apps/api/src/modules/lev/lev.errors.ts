import { HttpException } from '@nestjs/common';

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

export type LevErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'AUTH_FORBIDDEN'
  | 'NOT_FOUND'
  | 'LEV_INVALID_RANGE'
  | 'LEV_NO_WORKING_DAY'
  | 'LEV_INSUFFICIENT_BALANCE'
  | 'LEV_OVERLAP'
  | 'LEV_NOT_APPROVER'
  | 'LEV_SELF_APPROVAL'
  | 'LEV_INVALID_STATE'
  | 'LEV_NOT_FOUND'
  | 'CONFLICT';

export class LevHttpException extends HttpException {
  constructor(status: number, public readonly code: LevErrorCode, detail: string) {
    super({ type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, code }, status);
  }
}

export const levErrors = {
  badRequest: (detail: string) => new LevHttpException(400, 'BAD_REQUEST', detail),
  validationFailed: (detail: string) => new LevHttpException(422, 'VALIDATION_FAILED', detail),
  forbidden: () => new LevHttpException(403, 'AUTH_FORBIDDEN', 'Not permitted.'),
  notFound: () => new LevHttpException(404, 'NOT_FOUND', 'Resource not found.'),
  invalidRange: () => new LevHttpException(422, 'LEV_INVALID_RANGE', 'end_date must be on or after start_date.'),
  noWorkingDay: () => new LevHttpException(422, 'LEV_NO_WORKING_DAY', 'The range contains no working day.'),
  insufficientBalance: () =>
    new LevHttpException(422, 'LEV_INSUFFICIENT_BALANCE', 'Available leave balance is insufficient.'),
  overlap: () => new LevHttpException(422, 'LEV_OVERLAP', 'The request overlaps an existing leave request.'),
  notApprover: () => new LevHttpException(403, 'LEV_NOT_APPROVER', 'Not the authorized approver.'),
  selfApproval: () => new LevHttpException(403, 'LEV_SELF_APPROVAL', 'Self-approval is not allowed.'),
  invalidState: () => new LevHttpException(409, 'LEV_INVALID_STATE', 'The request is not in a valid state.'),
  requestNotFound: () => new LevHttpException(404, 'LEV_NOT_FOUND', 'Leave request not found.'),
  conflict: (detail: string) => new LevHttpException(409, 'CONFLICT', detail),
};
