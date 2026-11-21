import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  exitReasonNameSchema,
  stockEntrySchema,
  stockExitSchema,
  stockMinimumSchema,
  stockTransferSchema,
} from 'shared/schemas';
import type { z } from 'zod';
import {
  Authenticated,
  CompanyAdmin,
  MinRole,
} from '../../core/context/policy.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { StockOperationsService } from './stock-operations.service.js';
import { StockQueriesService } from './stock-queries.service.js';

type Status = 'ACTIVE' | 'INACTIVE' | 'ALL' | null;

@Resolver()
export class StockResolver {
  constructor(
    private readonly queries: StockQueriesService,
    private readonly ops: StockOperationsService,
  ) {}

  @MinRole('OPERATOR')
  @Query()
  stock(
    @Args('search') search?: string | null,
    @Args('brandId') brandId?: string | null,
    @Args('belowMinimum') belowMinimum?: boolean | null,
  ) {
    return this.queries.list(search, brandId, belowMinimum);
  }

  @MinRole('OPERATOR')
  @Query()
  stockItem(@Args('productId') productId: string) {
    return this.queries.item(productId);
  }

  @MinRole('BACK_OFFICE')
  @Query()
  stockHistory(
    @Args('productId') productId: string,
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.queries.history(productId, first, after);
  }

  /** ADMIN manages the list; BACK_OFFICE reads it to register exits. */
  @Authenticated()
  @Query()
  exitReasons(@Args('status') status?: Status) {
    return this.ops.reasons(status);
  }

  @CompanyAdmin()
  @Query()
  transfers(
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.ops.transfers(first, after);
  }

  @CompanyAdmin()
  @Mutation()
  createExitReason(
    @Args(new ZodPipe(exitReasonNameSchema)) args: { name: string },
  ) {
    return this.ops.createReason(args.name);
  }

  @CompanyAdmin()
  @Mutation()
  renameExitReason(
    @Args('id') id: string,
    @Args(new ZodPipe(exitReasonNameSchema.passthrough())) args: {
      name: string;
    },
  ) {
    return this.ops.renameReason(id, args.name);
  }

  @CompanyAdmin()
  @Mutation()
  setExitReasonActive(@Args('id') id: string, @Args('active') active: boolean) {
    return this.ops.setReasonActive(id, active);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  stockEntry(
    @Args('input', new ZodPipe(stockEntrySchema)) input: z.output<
      typeof stockEntrySchema
    >,
  ) {
    return this.ops.entry(input.productId, input.quantity, input.note);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  stockExit(
    @Args('input', new ZodPipe(stockExitSchema)) input: z.output<
      typeof stockExitSchema
    >,
  ) {
    return this.ops.exit(
      input.productId,
      input.quantity,
      input.reasonId,
      input.justification,
    );
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  setStockLocation(
    @Args('productId') productId: string,
    @Args('location') location?: string | null,
  ) {
    return this.ops.setLocation(productId, location?.trim() || null);
  }

  @MinRole('BRANCH_ADMIN')
  @Mutation()
  setStockMinimum(
    @Args(new ZodPipe(stockMinimumSchema)) args: z.output<
      typeof stockMinimumSchema
    >,
  ) {
    return this.ops.setMinimum(args.productId, args.minimum);
  }

  @CompanyAdmin()
  @Mutation()
  transferStock(
    @Args('input', new ZodPipe(stockTransferSchema))
    input: z.output<typeof stockTransferSchema>,
  ) {
    return this.ops.transfer(input);
  }
}
