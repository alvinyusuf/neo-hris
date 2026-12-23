import { Injectable } from '@nestjs/common';

/**
 * Placeholder SYS application service. Provisioning (D-029) is HR Admin-only
 * through user:provision; HR Admin never receives user:manage.
 */
@Injectable()
export class SysService {}
