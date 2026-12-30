import { Injectable } from '@nestjs/common';
import { AttService } from '../att/att.service';
import { EmpService } from '../emp/emp.service';
import { LevService } from '../lev/lev.service';

@Injectable()
export class RptService {
  constructor(
    private readonly employees: EmpService,
    private readonly attendance: AttService,
    private readonly leave: LevService,
  ) {}

  async summary(tenantId: string) {
    const now = new Date();
    const [employees, attendance, pendingLeave] = await Promise.all([
      this.employees.countCurrentEmployees(tenantId),
      this.attendance.countDashboardAttendance(tenantId, now),
      this.leave.countPendingRequests(tenantId),
    ]);

    return {
      employee_count: employees,
      present_today: attendance.present,
      late_today: attendance.late,
      pending_leave_requests: pendingLeave,
    };
  }
}
