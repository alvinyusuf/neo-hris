/**
 * Central permission catalog for the MVP. Names follow
 * `<resource>:<action>[:<scope>]` from PERMISSION-MATRIX §4.
 */
export const PERMISSIONS = {
  attendanceClockSelf: 'attendance_event:clock:self',
  attendanceReadSelf: 'attendance_event:read:self',
  attendanceReadTenant: 'attendance_event:read:tenant',
  leaveCreateSelf: 'leave_request:create',
  leaveReadSelf: 'leave_request:read:own',
  leaveReadTeam: 'leave_request:read:team',
  leaveReadTenant: 'leave_request:read:tenant',
  leaveDecideTeam: 'leave_request:decide:team',
  leaveDecideFallback: 'leave_request:decide:fallback',
  leaveCancelPendingSelf: 'leave_request:cancel:own',
  leaveCancelApproved: 'leave_request:cancel_approved',
  leaveBalanceReadSelf: 'leave_balance:read:own',
  leaveBalanceReadTenant: 'leave_balance:read:tenant',
  leaveTypeManage: 'leave_type:manage',
  holidayManage: 'holiday:manage',
  employeeManage: 'employee:manage',
  employeeReadOwn: 'employee:read:own',
  employeeReadTeam: 'employee:read:team',
  userManage: 'user:manage',
  userProvision: 'user:provision',
  workLocationManage: 'work_location:manage',
  attendancePolicyManage: 'attendance_policy:manage',
  attendanceConfigManage: 'attendance_config:manage',
  companySettingsManage: 'company_settings:manage',
  dashboardRead: 'dashboard:read:tenant',
  auditLogRead: 'audit_log:read',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const MVP_ROLES = ['COMPANY_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE'] as const;
export type MvpRole = (typeof MVP_ROLES)[number];

const EMPLOYEE_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.attendanceClockSelf,
  PERMISSIONS.attendanceReadSelf,
  PERMISSIONS.leaveCreateSelf,
  PERMISSIONS.leaveReadSelf,
  PERMISSIONS.leaveCancelPendingSelf,
  PERMISSIONS.leaveBalanceReadSelf,
  PERMISSIONS.employeeReadOwn,
];

const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  EMPLOYEE: EMPLOYEE_PERMISSIONS,
  MANAGER: [
    ...EMPLOYEE_PERMISSIONS,
    PERMISSIONS.leaveReadTeam,
    PERMISSIONS.leaveDecideTeam,
    PERMISSIONS.employeeReadTeam,
  ],
  HR_ADMIN: [
    PERMISSIONS.attendanceReadSelf,
    PERMISSIONS.attendanceReadTenant,
    PERMISSIONS.leaveReadTenant,
    PERMISSIONS.leaveDecideFallback,
    PERMISSIONS.leaveCancelApproved,
    PERMISSIONS.leaveBalanceReadTenant,
    PERMISSIONS.leaveTypeManage,
    PERMISSIONS.holidayManage,
    PERMISSIONS.employeeManage,
    PERMISSIONS.employeeReadOwn,
    PERMISSIONS.userProvision,
    PERMISSIONS.dashboardRead,
    PERMISSIONS.auditLogRead,
  ],
  COMPANY_ADMIN: [
    PERMISSIONS.workLocationManage,
    PERMISSIONS.attendancePolicyManage,
    PERMISSIONS.attendanceConfigManage,
    PERMISSIONS.attendanceReadSelf,
    PERMISSIONS.attendanceReadTenant,
    PERMISSIONS.leaveReadTenant,
    PERMISSIONS.leaveCancelApproved,
    PERMISSIONS.leaveBalanceReadTenant,
    PERMISSIONS.leaveTypeManage,
    PERMISSIONS.holidayManage,
    PERMISSIONS.employeeManage,
    PERMISSIONS.employeeReadOwn,
    PERMISSIONS.userManage,
    PERMISSIONS.companySettingsManage,
    PERMISSIONS.dashboardRead,
    PERMISSIONS.auditLogRead,
  ],
};

export function permissionsForRole(role: string): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

export function isMvpRole(role: string): role is MvpRole {
  return (MVP_ROLES as readonly string[]).includes(role);
}
