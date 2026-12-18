import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

/**
 * Placeholder EMP controller. Employee CRUD routes are added when the SRS-EMPLOYEE
 * contract is implemented. There is no delete route.
 */
@ApiTags('employees')
@Controller('employees')
export class EmpController {}
