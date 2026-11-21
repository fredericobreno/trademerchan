import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { updateBrandingSchema } from 'shared/schemas';
import type { z } from 'zod';
import { CompanyAdmin, Public } from '../../core/context/policy.js';
import { AllowSuspendedTenant } from '../../core/context/transaction.interceptor.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { BrandingService } from './branding.service.js';

@Resolver()
export class BrandingResolver {
  constructor(private readonly branding: BrandingService) {}

  @Public()
  @AllowSuspendedTenant()
  @Query()
  tenantBranding() {
    return this.branding.current();
  }

  @CompanyAdmin()
  @Mutation()
  updateBranding(
    @Args('input', new ZodPipe(updateBrandingSchema))
    input: z.output<typeof updateBrandingSchema>,
  ) {
    return this.branding.update(input);
  }
}
