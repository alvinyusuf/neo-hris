import { Module } from '@nestjs/common';
import { EmpController } from './emp.controller';
import { EmpService } from './emp.service';

/**
 * EMP: employee master data and emergency contacts. No hard delete.
 * Account provisioning is owned by SYS (POST /employees/{id}/account).
 */
@Module({
  controllers: [EmpController],
  providers: [EmpService],
  exports: [EmpService],
})
export class EmpModule {}
