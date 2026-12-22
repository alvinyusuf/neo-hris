import { LeaveRequestStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class LeaveTypeCreateDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  code!: string;

  @IsOptional()
  @IsBoolean()
  deducts_balance?: boolean;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class LeaveTypeUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsBoolean()
  deducts_balance?: boolean;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class LeaveRequestCreateDto {
  @IsUUID()
  leave_type_id!: string;

  @IsDateString()
  start_date!: string;

  @IsDateString()
  end_date!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class LeaveDecisionDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class LeaveCancelDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class LeaveRequestListQueryDto {
  @IsOptional()
  @IsUUID()
  employee_id?: string;

  @IsOptional()
  @IsEnum(LeaveRequestStatus)
  status?: LeaveRequestStatus;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class HolidayCreateDto {
  @IsDateString()
  holiday_date!: string;

  @IsString()
  @MinLength(1)
  name!: string;
}

export class HolidayListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}

export class LeaveBalanceQueryDto {
  @IsOptional()
  @IsUUID()
  employee_id?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  leave_year?: number;
}
