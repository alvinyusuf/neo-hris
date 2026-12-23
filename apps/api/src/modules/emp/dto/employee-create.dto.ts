import { EmployeeStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class EmployeeCreateDto {
  @IsString()
  @IsNotEmpty()
  employee_no!: string;

  @IsString()
  @IsNotEmpty()
  full_name!: string;

  @IsDateString()
  join_date!: string;

  @IsOptional()
  @IsEnum(EmployeeStatus)
  status?: EmployeeStatus;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsDateString()
  birth_date?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsUUID()
  department_id?: string;

  @IsOptional()
  @IsUUID()
  position_id?: string;

  @IsOptional()
  @IsUUID()
  work_location_id?: string;

  @IsOptional()
  @IsUUID()
  manager_id?: string;
}
