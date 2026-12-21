import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class ProvisionAccountDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(12)
  temporary_password!: string;

  /** Only EMPLOYEE is accepted; other values are rejected with 403 by the service. */
  @IsOptional()
  @IsString()
  role?: string;
}
