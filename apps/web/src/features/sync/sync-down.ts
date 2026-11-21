import type { ApolloClient } from '@apollo/client';
import { BranchSnapshotDocument } from 'shared/web';
import type { OfflineDb } from './db';

/**
 * Downloads the branch data: everything the first time, then only changes
 * since the last sync.
 */
export const syncDown = async (
  client: ApolloClient,
  db: OfflineDb,
  branchId: string,
) => {
  const meta = await db.meta.get(branchId);
  const { data } = await client.query({
    query: BranchSnapshotDocument,
    variables: { since: meta?.lastSyncedAt ?? null },
    fetchPolicy: 'network-only',
  });
  if (!data) return;
  const snap = data.branchSnapshot;
  await db.transaction(
    'rw',
    [db.clients, db.products, db.stock, db.meta],
    async () => {
      if (snap.full) {
        await db.clients.where('branchId').equals(branchId).delete();
        await db.products.where('branchId').equals(branchId).delete();
        await db.stock.where('branchId').equals(branchId).delete();
      }
      await db.clients.bulkPut(
        snap.clients.map((c) => ({
          branchId,
          id: c.id,
          code: c.code,
          name: c.tradeName || c.legalName,
          place: [c.district, c.city].filter(Boolean).join(', '),
          active: c.active,
        })),
      );
      await db.products.bulkPut(snap.products.map((p) => ({ branchId, ...p })));
      await db.stock.bulkPut(snap.stock.map((s) => ({ branchId, ...s })));
      await db.meta.put({ branchId, lastSyncedAt: snap.serverTime });
    },
  );
};
