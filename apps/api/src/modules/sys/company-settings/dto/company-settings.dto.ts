import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CompanySettingsUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  default_timezone?: string;

  @IsOptional()
  @IsString()
  default_work_start_time?: string;

  @IsOptional()
  @IsString()
  default_work_end_time?: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  default_working_days?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  default_late_grace_minutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  default_gps_accuracy_threshold_m?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  default_gps_radius_m?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  annual_leave_entitlement_days?: number;
}
