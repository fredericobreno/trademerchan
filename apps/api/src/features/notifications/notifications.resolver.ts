import {
  Args,
  Context,
  Mutation,
  Query,
  Resolver,
  Subscription,
} from '@nestjs/graphql';
import { Authenticated, Public } from '../../core/context/policy.js';
import { unauthenticated } from '../../core/graphql/errors.js';
import type { GraphQLContext } from '../../core/graphql/graphql.module.js';
import { pubsub, topics, wsAuthOf } from '../../core/realtime/realtime.js';
import { NotificationsService } from './notifications.service.js';
import { PushService } from './push.service.js';

@Resolver('Notification')
export class NotificationsResolver {
  constructor(
    private readonly service: NotificationsService,
    private readonly push: PushService,
  ) {}

  @Authenticated()
  @Query()
  notifications(
    @Args('first') first?: number | null,
    @Args('after') after?: string | null,
  ) {
    return this.service.list(first, after);
  }

  @Authenticated()
  @Query()
  unreadNotificationsCount() {
    return this.service.unreadCount();
  }

  @Authenticated()
  @Mutation()
  markNotificationRead(@Args('id') id: string) {
    return this.service.markRead(id);
  }

  @Authenticated()
  @Mutation()
  markAllNotificationsRead() {
    return this.service.markAllRead();
  }

  @Public()
  @Query()
  vapidPublicKey() {
    return this.push.publicKey();
  }

  @Authenticated()
  @Mutation()
  subscribePush(
    @Args('input') input: { endpoint: string; p256dh: string; auth: string },
    @Context() ctx: GraphQLContext,
  ) {
    return this.push.subscribe(input, ctx.req.headers['user-agent']);
  }

  @Authenticated()
  @Mutation()
  unsubscribePush(@Args('endpoint') endpoint: string) {
    return this.push.unsubscribe(endpoint);
  }

  @Subscription()
  notificationAdded(@Context() ctx: GraphQLContext) {
    const auth = wsAuthOf(ctx);
    if (!auth) throw unauthenticated();
    return pubsub.asyncIterableIterator(
      topics.notifications(auth.tenantId, auth.userId),
    );
  }
}
