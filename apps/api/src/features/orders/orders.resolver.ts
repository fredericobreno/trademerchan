import {
  Args,
  Context,
  Mutation,
  Query,
  Resolver,
  Subscription,
} from '@nestjs/graphql';
import { roleAtLeast } from 'shared';
import {
  approveOrderSchema,
  createOrderSchema,
  orderJustificationSchema,
  rejectOrderSchema,
  updateOrderSchema,
} from 'shared/schemas';
import type { z } from 'zod';
import { MinRole } from '../../core/context/policy.js';
import { forbidden, unauthenticated } from '../../core/graphql/errors.js';
import type { GraphQLContext } from '../../core/graphql/graphql.module.js';
import { ZodPipe } from '../../core/graphql/zod.pipe.js';
import { pubsub, topics, wsAuthOf } from '../../core/realtime/realtime.js';
import { OrderFlowService } from './order-flow.service.js';
import { type OrderFilter, OrdersService } from './orders.service.js';

@Resolver('Order')
export class OrdersResolver {
  constructor(
    private readonly orders: OrdersService,
    private readonly flow: OrderFlowService,
  ) {}

  @MinRole('OPERATOR')
  @Query('orders')
  list(
    @Args('filter') filter?: OrderFilter | null,
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.orders.list(filter ?? {}, first, after);
  }

  @MinRole('OPERATOR')
  @Query('order')
  get(@Args('id') id: string) {
    return this.orders.get(id);
  }

  @MinRole('OPERATOR')
  @Query()
  clientOrders(
    @Args('clientId') clientId: string,
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.orders.clientOrders(clientId, first, after);
  }

  @MinRole('OPERATOR')
  @Mutation()
  createOrder(
    @Args('input', new ZodPipe(createOrderSchema)) input: z.output<
      typeof createOrderSchema
    >,
  ) {
    return this.orders.create(input);
  }

  @MinRole('OPERATOR')
  @Mutation()
  updateOrder(
    @Args('id') id: string,
    @Args('input', new ZodPipe(updateOrderSchema)) input: z.output<
      typeof updateOrderSchema
    >,
  ) {
    return this.orders.update(id, input);
  }

  @MinRole('OPERATOR')
  @Mutation()
  cancelOrder(
    @Args(new ZodPipe(orderJustificationSchema)) args: z.output<
      typeof orderJustificationSchema
    >,
  ) {
    return this.flow.cancel(args.id, args.justification, args.offline);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  approveOrder(
    @Args(new ZodPipe(approveOrderSchema)) args: z.output<
      typeof approveOrderSchema
    >,
  ) {
    return this.flow.approve(args.id, args.items);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  rejectOrder(
    @Args(new ZodPipe(rejectOrderSchema)) args: z.output<
      typeof rejectOrderSchema
    >,
  ) {
    return this.flow.reject(args.id, args.reason);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  advanceOrder(@Args('id') id: string) {
    return this.flow.advance(id);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  returnOrder(
    @Args(new ZodPipe(orderJustificationSchema)) args: z.output<
      typeof orderJustificationSchema
    >,
  ) {
    return this.flow.returnOrder(args.id, args.justification);
  }

  @MinRole('BACK_OFFICE')
  @Mutation()
  undoOrderStatus(@Args('id') id: string) {
    return this.flow.undo(id);
  }

  @Subscription()
  orderChanged(@Context() ctx: GraphQLContext) {
    const auth = wsAuthOf(ctx);
    if (!auth) throw unauthenticated();
    if (
      !auth.branchId ||
      !auth.role ||
      !roleAtLeast(auth.role, 'BACK_OFFICE')
    ) {
      throw forbidden();
    }
    return pubsub.asyncIterableIterator(
      topics.orders(auth.tenantId, auth.branchId),
    );
  }
}
