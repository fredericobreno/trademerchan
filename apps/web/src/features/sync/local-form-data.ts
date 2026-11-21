import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { type OrderFormData, useOnlineOrderFormData } from '@/features/orders';
import { useOnline } from '@/lib/online';
import { useSync } from './sync-provider';

/** Order form data from the device (last sync) while offline. */
const useLocalOrderFormData = (enabled: boolean): OrderFormData => {
  const { db, branchId } = useSync();
  const [data, setData] = useState<OrderFormData>({
    clients: [],
    products: [],
    loading: true,
  });
  useEffect(() => {
    if (!enabled || !db || !branchId) return;
    const sub = liveQuery(async () => {
      const [clients, products, stock] = await Promise.all([
        db.clients.where('branchId').equals(branchId).toArray(),
        db.products.where('branchId').equals(branchId).toArray(),
        db.stock.where('branchId').equals(branchId).toArray(),
      ]);
      const available = new Map(stock.map((s) => [s.productId, s.available]));
      return {
        loading: false,
        clients: clients
          .filter((c) => c.active)
          .sort((a, b) => a.code - b.code)
          .map(({ id, code, name, place }) => ({ id, code, name, place })),
        products: products
          .filter((p) => p.orderable)
          .sort((a, b) => a.code - b.code)
          .map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            brandName: p.brandName,
            available: available.get(p.id) ?? 0,
          })),
      };
    }).subscribe({
      next: setData,
      error: (error: unknown) =>
        console.error('Offline data read failed', error),
    });
    return () => sub.unsubscribe();
  }, [enabled, db, branchId]);
  return data;
};

/** Online: the API. Offline: the device copy. */
export const useHybridOrderFormData = (): OrderFormData => {
  const online = useOnline();
  const remote = useOnlineOrderFormData(!online);
  const local = useLocalOrderFormData(!online);
  return online ? remote : local;
};
