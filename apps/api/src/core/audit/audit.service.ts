import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { requireContext } from '../context/request-context.js';
import { PrismaService } from '../database/prisma.service.js';

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
  /** Defaults to the branch selected by the actor. */
  branchId?: string | null;
};

const toJson = (value: unknown) =>
  value === undefined
    ? undefined
    : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

/**
 * Writes `audit_log` rows inside the current transaction, so a rolled back
 * request leaves no trace.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry) {
    const { actor } = requireContext();
    await this.prisma.db.auditLog.create({
      data: {
        actorId: actor?.userId ?? null,
        actorName:
          actor?.kind === 'platform'
            ? `${actor.name} (plataforma)`
            : (actor?.name ?? 'Sistema'),
        actorRole:
          actor?.kind === 'user' ? actor.role : actor ? 'SUPER_ADMIN' : null,
        branchId:
          entry.branchId !== undefined
            ? entry.branchId
            : actor?.kind === 'user'
              ? actor.branchId
              : null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        summary: entry.summary,
        before: toJson(entry.before),
        after: toJson(entry.after),
      },
    });
  }
}
