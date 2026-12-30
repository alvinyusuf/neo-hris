import { BadRequestException, Controller, Get, Header, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthPrincipal } from '../sys/auth/auth.guard';
import { PasswordChangeRequiredGuard } from '../sys/auth/password-change-required.guard';
import { PermissionsGuard, RequirePermissions } from '../sys/auth/permissions.guard';
import { PERMISSIONS } from '../sys/auth/permissions';
import { CurrentPrincipal } from '../sys/auth/principal.decorator';
import { RptService } from './rpt.service';

interface DashboardRequest {
  query: Record<string, unknown>;
  headers: Record<string, unknown>;
  body?: unknown;
}

@ApiTags('dashboard')
@Controller('dashboard')
@UseGuards(AuthGuard, PermissionsGuard, PasswordChangeRequiredGuard)
export class RptController {
  constructor(private readonly rpt: RptService) {}

  @Get('summary')
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(PERMISSIONS.dashboardRead)
  summary(@CurrentPrincipal() principal: AuthPrincipal, @Req() request: DashboardRequest) {
    const tenantHeaders = ['tenant_id', 'tenant-id', 'x-tenant-id', 'x-tenant_id'];
    if (
      Object.hasOwn(request.query, 'tenant_id') ||
      (request.body != null && Object.hasOwn(request.body, 'tenant_id')) ||
      tenantHeaders.some((name) => Object.hasOwn(request.headers, name))
    ) {
      throw new BadRequestException({
        type: 'about:blank',
        title: 'Bad Request',
        status: 400,
        code: 'TENANT_CONTEXT_FORBIDDEN',
        detail: 'Tenant context is derived from the authenticated principal.',
      });
    }
    return this.rpt.summary(principal.tid);
  }
}
