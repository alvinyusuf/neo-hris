import { IsOptional, IsString } from 'class-validator';

/**
 * Field presence is validated in AuthService so that each condition maps to the
 * approved contract code: missing company_code -> 400 COMPANY_CODE_REQUIRED,
 * malformed company_code -> 400 BAD_REQUEST, malformed email/missing password
 * -> 422 VALIDATION_FAILED.
 */
export class LoginDto {
  @IsOptional()
  @IsString()
  company_code?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  password?: string;
}
