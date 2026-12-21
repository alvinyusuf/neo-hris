import { EmployeeStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

/** employee_no and user_id are intentionally absent: immutable / derived. */
export class EmployeeUpdateDto {
  @IsOptional()
  @IsString()
  full_name?: string | null;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsDateString()
  birth_date?: string | null;

  @IsOptional()
  @IsString()
  address?: string | null;

  @IsOptional()
  @IsUUID()
  department_id?: string | null;

  @IsOptional()
  @IsUUID()
  position_id?: string | null;

  @IsOptional()
  @IsUUID()
  work_location_id?: string | null;

  @IsOptional()
  @IsUUID()
  manager_id?: string | null;

  @IsOptional()
  @IsEnum(EmployeeStatus)
  status?: EmployeeStatus;
}
