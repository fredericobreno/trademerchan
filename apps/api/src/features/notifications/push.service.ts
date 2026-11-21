import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service.js';
import { WebPushSender } from '../../core/push/web-push.sender.js';
import { currentUser } from '../auth/access.service.js';
import type { DeliveredNotification } from './notifications.service.js';

/**
 * Web Push delivery channel. Runs after commit; failures are logged and
 * dropped (no retry). Subscriptions the push service no longer knows are
 * removed.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: WebPushSender,
  ) {}

  publicKey() {
    return this.sender.publicKey;
  }

  async subscribe(
    input: { endpoint: string; p256dh: string; auth: string },
    userAgent?: string,
  ) {
    const { userId } = currentUser();
    await this.prisma.db.pushSubscription.deleteMany({
      where: { endpoint: input.endpoint },
    });
    await this.prisma.db.pushSubscription.create({
      data: { ...input, userId, userAgent: userAgent?.slice(0, 300) ?? null },
    });
    return true;
  }

  async unsubscribe(endpoint: string) {
    const { userId } = currentUser();
    await this.prisma.db.pushSubscription.deleteMany({
      where: { endpoint, userId },
    });
    return true;
  }

  /** Delivery channel registered in NotificationsService. */
  deliver = async (notifications: DeliveredNotification[]) => {
    if (!this.sender.enabled || notifications.length === 0) return;
    const tenantId = notifications[0]?.tenantId as string;
    await this.prisma.withTenant(tenantId, async () => {
      const userIds = [...new Set(notifications.map((n) => n.userId))];
      const subs = await this.prisma.db.pushSubscription.findMany({
        where: { userId: { in: userIds } },
      });
      for (const n of notifications) {
        const url = n.branchId ? `${n.link}?branch=${n.branchId}` : n.link;
        const payload = JSON.stringify({
          title: n.title,
          body: n.body,
          url,
          tag: n.id,
        });
        for (const sub of subs.filter((s) => s.userId === n.userId)) {
          try {
            const result = await this.sender.send(sub, payload);
            if (result === 'gone') {
              await this.prisma.db.pushSubscription.delete({
                where: { id: sub.id },
              });
            }
          } catch (error) {
            this.logger.error(
              `Push to ${sub.endpoint.slice(0, 40)}… failed: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
      }
    });
  };
}
