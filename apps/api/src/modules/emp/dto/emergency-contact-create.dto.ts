import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class EmergencyContactCreateDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  relationship?: string;

  @IsString()
  @IsNotEmpty()
  phone!: string;

  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;
}
