import { Injectable } from '@nestjs/common';
import { pageQuery, toPage } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

export type AuditFilter = {
  from?: string | null;
  to?: string | null;
  branchId?: string | null;
  entityType?: string | null;
  search?: string | null;
};

/** Day boundaries in America/Sao_Paulo (UTC-3, no daylight saving). */
const dayStart = (day: string) => new Date(`${day}T00:00:00.000-03:00`);

const json = (value: Prisma.JsonValue | null) =>
  value === null || value === undefined ? null : JSON.stringify(value, null, 2);

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    filter: AuditFilter = {},
    first?: number | null,
    after?: string | null,
  ) {
    const term = filter.search?.trim();
    const where: Prisma.AuditLogWhereInput = {
      ...(filter.branchId ? { branchId: filter.branchId } : {}),
      ...(filter.entityType ? { entityType: filter.entityType } : {}),
      ...(filter.from || filter.to
        ? {
            createdAt: {
              ...(filter.from ? { gte: dayStart(filter.from) } : {}),
              ...(filter.to
                ? {
                    lt: new Date(
                      dayStart(filter.to).getTime() + 24 * 60 * 60 * 1000,
                    ),
                  }
                : {}),
            },
          }
        : {}),
      ...(term
        ? {
            OR: [
              { actorName: { contains: term, mode: 'insensitive' } },
              { summary: { contains: term, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const { size, ...query } = pageQuery({ first, after });
    const rows = await this.prisma.db.auditLog.findMany({ where, ...query });
    const branchIds = [
      ...new Set(rows.flatMap((r) => (r.branchId ? [r.branchId] : []))),
    ];
    const branches = await this.prisma.db.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true },
    });
    const name = new Map(branches.map((b) => [b.id, b.name]));
    return toPage(
      rows.map((r) => ({
        ...r,
        branchName: r.branchId ? (name.get(r.branchId) ?? null) : null,
        before: json(r.before),
        after: json(r.after),
      })),
      size,
    );
  }

  async entityTypes() {
    const rows = await this.prisma.db.auditLog.findMany({
      distinct: ['entityType'],
      select: { entityType: true },
      orderBy: { entityType: 'asc' },
    });
    return rows.map((r) => r.entityType);
  }
}
