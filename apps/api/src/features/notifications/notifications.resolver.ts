import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Authenticated } from '../../core/context/policy.js';
import { NotificationsService } from './notifications.service.js';

@Resolver('Notification')
export class NotificationsResolver {
  constructor(private readonly service: NotificationsService) {}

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
}
