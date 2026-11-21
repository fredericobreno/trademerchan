import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformResolver } from './platform.resolver.js';
import { TenantAccessService } from './tenant-access.service.js';
import { TenantAdminsService } from './tenant-admins.service.js';
import { TenantHooks } from './tenant-hooks.js';
import { TenantsService } from './tenants.service.js';

@Module({
  imports: [AuthModule],
  providers: [
    TenantHooks,
    TenantsService,
    TenantAdminsService,
    TenantAccessService,
    PlatformResolver,
  ],
  exports: [TenantHooks],
})
export class PlatformModule {}
