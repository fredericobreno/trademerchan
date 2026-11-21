import { shellSlots } from '@/app/layout/shell-slots';
import { logoutGuards } from '@/features/auth';
import {
  orderFormSource,
  orderOutbox,
  ordersListSlots,
} from '@/features/orders';
import { isOnline, useOnline } from '@/lib/online';
import { OfflineBadge, OfflineBanner } from './components/offline-banner';
import { PendingOrders } from './components/pending-orders';
import { offlineDb } from './db';
import { useHybridOrderFormData } from './local-form-data';
import { queueCancel, queueOrder } from './outbox';
import { currentSyncScope } from './scope';

shellSlots.banner.push(OfflineBanner);
shellSlots.headerEnd.unshift(OfflineBadge);
ordersListSlots.push(PendingOrders);

orderFormSource.useData = useHybridOrderFormData;
orderOutbox.useOffline = () => !useOnline();
orderOutbox.save = async (order) => {
  const { db, branchId, clientName } = currentSyncScope(order.clientId);
  await queueOrder(db, branchId, { ...order, clientName: await clientName });
};
orderOutbox.cancel = async (id, justification) => {
  const { db, branchId } = currentSyncScope();
  await queueCancel(db, branchId, id, justification);
};

/** Logging out with pending actions asks first; they stay on the device. */
logoutGuards.push(async (userId) => {
  const count = await offlineDb(userId).outbox.count();
  if (count === 0) return true;
  return window.confirm(
    `Há ${count} ação(ões) feitas offline ainda não enviadas. Elas ficam no aparelho e serão enviadas no seu próximo login. Sair mesmo assim?`,
  );
});

export { SyncProvider, useSync } from './sync-provider';
export { isOnline };
