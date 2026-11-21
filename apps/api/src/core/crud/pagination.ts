export type PageArgs = { first?: number | null; after?: string | null };

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

/**
 * Cursor pagination by UUIDv7 id, newest first. Fetches one extra row to know
 * whether there is a next page.
 */
export const pageQuery = ({ first, after }: PageArgs) => {
  const take = Math.min(Math.max(first ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  return {
    take: take + 1,
    ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    orderBy: { id: 'desc' as const },
    size: take,
  };
};

export const toPage = <T extends { id: string }>(rows: T[], size: number) => {
  const nodes = rows.slice(0, size);
  return {
    nodes,
    pageInfo: {
      hasNextPage: rows.length > size,
      endCursor: nodes.at(-1)?.id ?? null,
    },
  };
};

/** `contains` filter, case-insensitive, ignoring empty input. */
export const searchFilter = (search?: string | null) =>
  search?.trim()
    ? { contains: search.trim(), mode: 'insensitive' as const }
    : undefined;

export const activeFilter = (status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null) =>
  status === 'ALL' ? undefined : status === 'INACTIVE' ? false : true;
