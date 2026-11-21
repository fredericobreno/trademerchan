import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { brandSchema, productSchema } from 'shared/schemas';
import type { z } from 'zod';
import { Authenticated } from '../../core/context/policy.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { CatalogService } from './catalog.service.js';

type Status = 'ACTIVE' | 'INACTIVE' | 'ALL' | null;

/** Read by every role; the service checks who may change what. */
@Resolver()
export class CatalogResolver {
  constructor(private readonly service: CatalogService) {}

  @Authenticated()
  @Query()
  brands(@Args('status') status?: Status) {
    return this.service.brands(status);
  }

  @Authenticated()
  @Query()
  products(
    @Args('status') status?: Status,
    @Args('search') search?: string | null,
    @Args('brandId') brandId?: string | null,
  ) {
    return this.service.products(status, search, brandId);
  }

  @Authenticated()
  @Mutation()
  createBrand(
    @Args('input', new ZodPipe(brandSchema)) input: z.output<
      typeof brandSchema
    >,
  ) {
    return this.service.createBrand(input);
  }

  @Authenticated()
  @Mutation()
  updateBrand(
    @Args('id') id: string,
    @Args('input', new ZodPipe(brandSchema)) input: z.output<
      typeof brandSchema
    >,
  ) {
    return this.service.updateBrand(id, input);
  }

  @Authenticated()
  @Mutation()
  setBrandActive(@Args('id') id: string, @Args('active') active: boolean) {
    return this.service.setBrandActive(id, active);
  }

  @Authenticated()
  @Mutation()
  createProduct(
    @Args('input', new ZodPipe(productSchema)) input: z.output<
      typeof productSchema
    >,
  ) {
    return this.service.createProduct(input);
  }

  @Authenticated()
  @Mutation()
  updateProduct(
    @Args('id') id: string,
    @Args('input', new ZodPipe(productSchema)) input: z.output<
      typeof productSchema
    >,
  ) {
    return this.service.updateProduct(id, input);
  }

  @Authenticated()
  @Mutation()
  setProductActive(@Args('id') id: string, @Args('active') active: boolean) {
    return this.service.setProductActive(id, active);
  }
}
