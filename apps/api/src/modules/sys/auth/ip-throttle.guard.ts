import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IpThrottleService } from './ip-throttle.service';

interface IpRequest {
  ip?: string;
}

@Injectable()
export class IpThrottleGuard implements CanActivate {
  constructor(private readonly throttle: IpThrottleService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IpRequest>();
    this.throttle.checkRequest(request.ip);
    this.throttle.assertNotLocked(request.ip);
    return true;
  }
}
