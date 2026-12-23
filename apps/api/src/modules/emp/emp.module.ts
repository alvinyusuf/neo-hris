import { Module } from '@nestjs/common';
import { AuthModule } from '../sys/auth/auth.module';
import { EmpController } from './emp.controller';
import { EmpRepository } from './emp.repository';
import { EmpService } from './emp.service';

/**
 * EMP: employee identity CRUD (no delete), tenant-scoped with permission
 * enforcement. Account provisioning is a separate SYS operation (D-029).
 */
@Module({
  imports: [AuthModule],
  controllers: [EmpController],
  providers: [EmpService, EmpRepository],
  exports: [EmpService],
})
export class EmpModule {}
