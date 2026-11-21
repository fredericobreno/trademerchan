import { Injectable, Logger } from '@nestjs/common';
import type { BranchRole, NotificationType } from 'shared';
import { currentContext } from '../../core/context/request-context.js';
import { pageQuery, toPage } from '../../core/crud/pagination.js';
import {
  onAfterCommit,
  PrismaService,
} from '../../core/database/prisma.service.js';
import { notFound } from '../../core/graphql/errors.js';
import { pubsub, topics } from '../../core/realtime/realtime.js';
import { currentUser } from '../auth/access.service.js';

export type NotificationPayload = {
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  branchId: string | null;
};

export type DeliveredNotification = NotificationPayload & {
  id: string;
  userId: string;
  tenantId: string;
  createdAt: Date;
};

/** A delivery channel (web push, real time) run after commit. */
export type NotificationChannel = (
  notifications: DeliveredNotification[],
) => Promise<void>;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly channels: NotificationChannel[] = [];

  constructor(private readonly prisma: PrismaService) {}

  addChannel(channel: NotificationChannel) {
    this.channels.push(channel);
  }

  /** Stores one notification per user in the current transaction. */
  async notifyUsers(userIds: string[], payload: NotificationPayload) {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return [];
    const tenantId = currentContext()?.tenantId;
    if (!tenantId) throw new Error('notifyUsers needs a tenant');
    const rows = await this.prisma.db.notification.createManyAndReturn({
      data: unique.map((userId) => ({ userId, ...payload })),
    });
    const delivered = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      tenantId,
      createdAt: r.createdAt,
      ...payload,
    }));
    onAfterCommit(async () => {
      for (const n of delivered) {
        await pubsub.publish(topics.notifications(n.tenantId, n.userId), {
          notificationAdded: {
            id: n.id,
            type: n.type,
            title: n.title,
            body: n.body,
            link: n.link,
            branchId: n.branchId,
            branchName: null,
            read: false,
            createdAt: n.createdAt,
          },
        });
      }
      for (const channel of this.channels) {
        try {
          await channel(delivered);
        } catch (error) {
          this.logger.error(
            `Notification channel failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    });
    return delivered;
  }

  /** Notifies the active users of a branch with any of the roles. */
  async notifyBranchRoles(
    branchId: string,
    roles: BranchRole[],
    payload: Omit<NotificationPayload, 'branchId'>,
  ) {
    const memberships = await this.prisma.db.membership.findMany({
      where: { branchId, role: { in: roles }, user: { active: true } },
      select: { userId: true },
    });
    return this.notifyUsers(
      memberships.map((m) => m.userId),
      { ...payload, branchId },
    );
  }

  async list(first?: number | null, after?: string | null) {
    const { userId } = currentUser();
    const { size, ...query } = pageQuery({ first, after });
    const rows = await this.prisma.db.notification.findMany({
      where: { userId },
      ...query,
    });
    const branchIds = [
      ...new Set(rows.flatMap((r) => (r.branchId ? [r.branchId] : []))),
    ];
    const branches = await this.prisma.db.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true },
    });
    const names = new Map(branches.map((b) => [b.id, b.name]));
    return toPage(
      rows.map((r) =>
        this.toGraph(r, r.branchId ? names.get(r.branchId) : null),
      ),
      size,
    );
  }

  unreadCount() {
    const { userId } = currentUser();
    return this.prisma.db.notification.count({
      where: { userId, readAt: null },
    });
  }

  async markRead(id: string) {
    const { userId } = currentUser();
    const row = await this.prisma.db.notification.findFirst({
      where: { id, userId },
    });
    if (!row) throw notFound('Notificação não encontrada.');
    const updated = row.readAt
      ? row
      : await this.prisma.db.notification.update({
          where: { id },
          data: { readAt: new Date() },
        });
    return this.toGraph(updated, null);
  }

  async markAllRead() {
    const { userId } = currentUser();
    const res = await this.prisma.db.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return res.count;
  }

  private toGraph(
    r: {
      id: string;
      type: string;
      title: string;
      body: string;
      link: string;
      branchId: string | null;
      readAt: Date | null;
      createdAt: Date;
    },
    branchName: string | null | undefined,
  ) {
    return {
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      link: r.link,
      branchId: r.branchId,
      branchName: branchName ?? null,
      read: r.readAt !== null,
      createdAt: r.createdAt,
    };
  }
}
