import {
  Args,
  Context,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import {
  createTenantSchema,
  tenantAdminSchema,
  updateTenantAdminSchema,
  updateTenantSchema,
} from 'shared/schemas';
import type { z } from 'zod';
import { PlatformOnly, Public } from '../../core/context/policy.js';
import type { GraphQLContext } from '../../core/graphql/graphql.module.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { TenantAccessService } from './tenant-access.service.js';
import { TenantAdminsService } from './tenant-admins.service.js';
import { TenantsService } from './tenants.service.js';

@Resolver('Tenant')
export class PlatformResolver {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly adminsService: TenantAdminsService,
    private readonly access: TenantAccessService,
  ) {}

  @PlatformOnly()
  @Query()
  tenants(@Args('search') search?: string | null) {
    return this.tenantsService.list(search);
  }

  @PlatformOnly()
  @Query()
  tenant(@Args('id') id: string) {
    return this.tenantsService.get(id);
  }

  @ResolveField()
  admins(@Parent() tenant: { id: string }) {
    return this.adminsService.list(tenant.id);
  }

  @PlatformOnly()
  @Mutation()
  createTenant(
    @Args('input', new ZodPipe(createTenantSchema))
    input: z.output<typeof createTenantSchema>,
  ) {
    return this.tenantsService.create(input);
  }

  @PlatformOnly()
  @Mutation()
  updateTenant(
    @Args('input', new ZodPipe(updateTenantSchema))
    input: z.output<typeof updateTenantSchema>,
  ) {
    return this.tenantsService.update(input);
  }

  @PlatformOnly()
  @Mutation()
  suspendTenant(@Args('id') id: string) {
    return this.tenantsService.setStatus(id, 'SUSPENDED');
  }

  @PlatformOnly()
  @Mutation()
  reactivateTenant(@Args('id') id: string) {
    return this.tenantsService.setStatus(id, 'ACTIVE');
  }

  @PlatformOnly()
  @Mutation()
  deleteTenant(@Args('id') id: string) {
    return this.tenantsService.remove(id);
  }

  @PlatformOnly()
  @Mutation()
  createTenantAdmin(
    @Args('input', new ZodPipe(tenantAdminSchema))
    input: z.output<typeof tenantAdminSchema>,
  ) {
    const { tenantId, ...data } = input;
    return this.adminsService.create(tenantId, data);
  }

  @PlatformOnly()
  @Mutation()
  updateTenantAdmin(
    @Args('input', new ZodPipe(updateTenantAdminSchema))
    input: z.output<typeof updateTenantAdminSchema>,
  ) {
    const { tenantId, userId, ...data } = input;
    return this.adminsService.update(tenantId, userId, data);
  }

  @PlatformOnly()
  @Mutation()
  setTenantAdminActive(
    @Args('tenantId') tenantId: string,
    @Args('userId') userId: string,
    @Args('active') active: boolean,
  ) {
    return this.adminsService.setActive(tenantId, userId, active);
  }

  @PlatformOnly()
  @Mutation()
  openTenant(@Args('id') id: string) {
    return this.access.open(id);
  }

  @Public()
  @Mutation()
  exchangeAccessCode(
    @Args('code') code: string,
    @Context() ctx: GraphQLContext,
  ) {
    return this.access.exchange(code, ctx.res);
  }
}
