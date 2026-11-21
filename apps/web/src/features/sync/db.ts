import Dexie, { type EntityTable } from 'dexie';

export type LocalClient = {
  branchId: string;
  id: string;
  code: number;
  name: string;
  place: string;
  active: boolean;
};

export type LocalProduct = {
  branchId: string;
  id: string;
  code: number;
  name: string;
  brandName: string;
  orderable: boolean;
};

export type LocalStock = {
  branchId: string;
  productId: string;
  available: number;
};

export type SyncMeta = { branchId: string; lastSyncedAt: string };

export type OutboxAction = {
  seq?: number;
  branchId: string;
  kind: 'create' | 'update' | 'cancel';
  orderId: string;
  /** Device date of the action (creation date of offline orders). */
  createdAt: string;
  clientId?: string;
  clientName?: string;
  note?: string | null;
  items?: { productId: string; quantity: number }[];
  justification?: string;
  /** Last error that is not about the connection, shown to the user. */
  error?: string;
};

/** IndexedDB of one user on this device (Dexie). */
export class OfflineDb extends Dexie {
  clients!: EntityTable<LocalClient, 'id'>;
  products!: EntityTable<LocalProduct, 'id'>;
  stock!: EntityTable<LocalStock, 'productId'>;
  meta!: EntityTable<SyncMeta, 'branchId'>;
  outbox!: EntityTable<OutboxAction, 'seq'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      clients: '[branchId+id], branchId',
      products: '[branchId+id], branchId',
      stock: '[branchId+productId], branchId',
      meta: 'branchId',
      outbox: '++seq, orderId, branchId',
    });
  }
}

let current: { key: string; db: OfflineDb } | null = null;

/** The outbox stays bound to the user: each user has a database. */
export const offlineDb = (userId: string) => {
  const key = `trademerchan:${window.location.host}:${userId}`;
  if (current?.key !== key) {
    current?.db.close();
    current = { key, db: new OfflineDb(key) };
  }
  return current.db;
};
