/**
 * Offline hooks of the order screens. The sync feature fills them; online
 * (default) nothing is queued.
 */
export type OutboxOrder = {
  id?: string;
  clientId: string;
  note: string | null;
  items: { productId: string; quantity: number }[];
};

export const orderOutbox: {
  useOffline: () => boolean;
  save: (order: OutboxOrder) => Promise<void>;
  cancel: (id: string, justification: string) => Promise<void>;
} = {
  useOffline: () => false,
  save: async () => {
    throw new Error('Sem conexão.');
  },
  cancel: async () => {
    throw new Error('Sem conexão.');
  },
};
