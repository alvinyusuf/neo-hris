import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class PaginationQueryDto {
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

export class WorkLocationCreateDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsString()
  timezone!: string;
}

export class WorkLocationUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class AttendancePolicyDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  gps_radius_m?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  gps_accuracy_threshold_m?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  late_grace_minutes?: number;

  @IsOptional()
  @IsString()
  work_start_time?: string;

  @IsOptional()
  @IsString()
  work_end_time?: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  working_days?: number[];
}
