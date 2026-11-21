import { Prisma } from '../../generated/prisma/client.js';
import type { Db } from '../database/prisma.service.js';
import { conflict } from '../graphql/errors.js';

/** Tables that have a user-chosen `code`, unique per tenant. */
export const CODE_TABLES = {
  BRANCH_GROUP: 'branch_groups',
  BRANCH: 'branches',
  BRAND: 'brands',
  PRODUCT: 'products',
  CLIENT: 'clients',
  USER: 'users',
} as const;

export type CodeEntity = keyof typeof CODE_TABLES;

/**
 * Next free code: max(code) + 1, counting inactive and deleted rows, so a code
 * is never reused. RLS limits it to the current tenant.
 */
export const nextCode = async (db: Db, table: string) => {
  if (!/^[a-z_]+$/.test(table)) throw new Error(`Invalid table ${table}`);
  const rows = await db.$queryRawUnsafe<{ next: number }[]>(
    `SELECT COALESCE(MAX(code), 0) + 1 AS next FROM "${table}"`,
  );
  return Number(rows[0]?.next ?? 1);
};

export const isUniqueViolation = (error: unknown, field?: string) => {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code !== 'P2002') return false;
  if (!field) return true;
  const target = JSON.stringify(error.meta ?? {});
  return target.includes(field);
};

/** Maps a duplicated `code` to a CONFLICT error with a pt-BR message. */
export const withUniqueCode = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error, 'code')) {
      throw conflict('Código já está em uso.', { field: 'code' });
    }
    throw error;
  }
};
