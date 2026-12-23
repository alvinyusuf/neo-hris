import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { IpThrottleService } from './ip-throttle.service';

interface IpRequest {
  ip?: string;
}

@Injectable()
export class IpThrottleGuard implements CanActivate {
  constructor(private readonly throttle: IpThrottleService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<IpRequest>();
    await this.throttle.checkRequest(request.ip);
    await this.throttle.assertNotLocked(request.ip);
    return true;
  }
}
