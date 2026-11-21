import { Global, Module, type OnModuleInit } from '@nestjs/common';
import { NotificationsResolver } from './notifications.resolver.js';
import { NotificationsService } from './notifications.service.js';
import { PushService } from './push.service.js';

@Global()
@Module({
  providers: [NotificationsService, PushService, NotificationsResolver],
  exports: [NotificationsService],
})
export class NotificationsModule implements OnModuleInit {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly push: PushService,
  ) {}

  onModuleInit() {
    this.notifications.addChannel(this.push.deliver);
  }
}
