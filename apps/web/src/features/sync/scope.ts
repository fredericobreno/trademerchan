import { offlineDb } from './db';

/** Who and where the outbox works for; set by the sync provider. */
export const syncScope: { userId: string | null; branchId: string | null } = {
  userId: null,
  branchId: null,
};

export const currentSyncScope = (clientId?: string) => {
  if (!syncScope.userId || !syncScope.branchId) {
    throw new Error('Sessão indisponível para salvar offline.');
  }
  const db = offlineDb(syncScope.userId);
  const branchId = syncScope.branchId;
  const clientName = clientId
    ? db.clients.get({ branchId, id: clientId }).then((c) => c?.name)
    : Promise.resolve(undefined);
  return { db, branchId, clientName };
};
