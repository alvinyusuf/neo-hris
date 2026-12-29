import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ACCESS_TOKEN_TTL_SECONDS } from './auth.constants';
import { AuthAttemptService } from './auth-attempt.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { IdentityKeyService } from './identity-key.service';
import { IpThrottleGuard } from './ip-throttle.guard';
import { IpThrottleService } from './ip-throttle.service';
import { PasswordChangeRequiredGuard } from './password-change-required.guard';
import { PermissionsGuard } from './permissions.guard';
import { RefreshSuccessorKeyService } from './refresh-successor-key.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
          throw new Error('JWT_SECRET is required');
        }
        return { secret, signOptions: { expiresIn: ACCESS_TOKEN_TTL_SECONDS } };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRepository,
    AuthAttemptService,
    IdentityKeyService,
    RefreshSuccessorKeyService,
    AuthGuard,
    IpThrottleService,
    IpThrottleGuard,
    PermissionsGuard,
    PasswordChangeRequiredGuard,
  ],
  exports: [
    JwtModule,
    AuthRepository,
    AuthGuard,
    IpThrottleService,
    IpThrottleGuard,
    PermissionsGuard,
    PasswordChangeRequiredGuard,
  ],
})
export class AuthModule {}
