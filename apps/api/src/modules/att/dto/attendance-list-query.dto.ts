import { AttendanceEventType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class AttendanceDayListQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  include_employee?: 'true' | 'false';

  @IsOptional()
  @IsUUID()
  employee_id?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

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

export class AttendanceEventListQueryDto extends AttendanceDayListQueryDto {
  @IsOptional()
  @IsEnum(AttendanceEventType)
  type?: AttendanceEventType;
}
