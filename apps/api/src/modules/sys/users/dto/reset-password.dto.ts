import { IsOptional, IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @MinLength(12)
  temporary_password!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
