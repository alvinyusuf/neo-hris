import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class EmergencyContactUpdateDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  relationship?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  phone?: string;

  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;
}
