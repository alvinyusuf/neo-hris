/**
 * MVP role -> permission map derived from PERMISSION-MATRIX §4.
 * Form: `<resource>:<action>[:<scope>]`. No Super Admin role exists in the MVP.
 */
export const MVP_ROLES = ['COMPANY_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE'] as const;
export type MvpRole = (typeof MVP_ROLES)[number];

const EMPLOYEE_PERMISSIONS = [
  'attendance_event:clock:self',
  'attendance_event:read:self',
  'leave_request:create:self',
  'leave_request:read:self',
  'leave_request:cancel_pending:self',
  'leave_balance:read:self',
  'employee:read:own',
];

const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  EMPLOYEE: EMPLOYEE_PERMISSIONS,
  MANAGER: [
    ...EMPLOYEE_PERMISSIONS,
    'leave_request:read:team',
    'leave_request:decide:team',
    'employee:read:team',
  ],
  HR_ADMIN: [
    'attendance_event:read:tenant',
    'leave_request:read:tenant',
    'leave_request:decide:fallback',
    'leave_balance:read:tenant',
    'leave_type:manage',
    'holiday:manage',
    'employee:manage',
    'employee:read:own',
    'user:provision',
    'dashboard:read',
    'audit_log:read',
  ],
  COMPANY_ADMIN: [
    'work_location:manage',
    'attendance_policy:manage',
    'leave_request:read:tenant',
    'leave_request:cancel_approved',
    'leave_balance:read:tenant',
    'leave_type:manage',
    'holiday:manage',
    'employee:manage',
    'employee:read:own',
    'user:manage',
    'company_settings:manage',
    'dashboard:read',
    'audit_log:read',
  ],
};

export function permissionsForRole(role: string): string[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

export function isMvpRole(role: string): role is MvpRole {
  return (MVP_ROLES as readonly string[]).includes(role);
}
