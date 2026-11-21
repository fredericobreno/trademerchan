import { type ApolloClient, CombinedGraphQLErrors } from '@apollo/client';
import {
  CancelOrderDocument,
  CreateOrderDocument,
  UpdateOrderDocument,
} from 'shared/web';
import type { OfflineDb, OutboxAction } from './db';

type OrderDraft = {
  id?: string;
  clientId: string;
  clientName?: string;
  note: string | null;
  items: { productId: string; quantity: number }[];
};

const pendingCreate = (db: OfflineDb, orderId: string) =>
  db.outbox
    .where('orderId')
    .equals(orderId)
    .filter((a) => a.kind === 'create')
    .first();

/** Queues a new order, or changes one still waiting to be sent. */
export const queueOrder = async (
  db: OfflineDb,
  branchId: string,
  draft: OrderDraft,
) => {
  if (draft.id) {
    const create = await pendingCreate(db, draft.id);
    if (create?.seq) {
      await db.outbox.update(create.seq, {
        note: draft.note,
        items: draft.items,
        error: undefined,
      });
      return draft.id;
    }
    await db.outbox.add({
      branchId,
      kind: 'update',
      orderId: draft.id,
      createdAt: new Date().toISOString(),
      note: draft.note,
      items: draft.items,
    });
    return draft.id;
  }
  const orderId = crypto.randomUUID();
  await db.outbox.add({
    branchId,
    kind: 'create',
    orderId,
    createdAt: new Date().toISOString(),
    clientId: draft.clientId,
    clientName: draft.clientName,
    note: draft.note,
    items: draft.items,
  });
  return orderId;
};

/** Queues a cancellation; an order never sent is simply dropped. */
export const queueCancel = async (
  db: OfflineDb,
  branchId: string,
  orderId: string,
  justification: string,
) => {
  const actions = await db.outbox.where('orderId').equals(orderId).toArray();
  if (
    actions.length > 0 &&
    actions.every((a) => a.kind !== 'cancel') &&
    actions[0]?.kind === 'create'
  ) {
    await db.outbox.where('orderId').equals(orderId).delete();
    return;
  }
  await db.outbox.add({
    branchId,
    kind: 'cancel',
    orderId,
    createdAt: new Date().toISOString(),
    justification,
  });
};

const send = (client: ApolloClient, action: OutboxAction) => {
  if (action.kind === 'create') {
    return client.mutate({
      mutation: CreateOrderDocument,
      variables: {
        input: {
          id: action.orderId,
          clientId: action.clientId ?? '',
          note: action.note ?? null,
          items: action.items ?? [],
          offline: true,
          createdAt: action.createdAt,
        },
      },
    });
  }
  if (action.kind === 'update') {
    return client.mutate({
      mutation: UpdateOrderDocument,
      variables: {
        id: action.orderId,
        input: {
          note: action.note ?? null,
          items: action.items ?? [],
          offline: true,
        },
      },
    });
  }
  return client.mutate({
    mutation: CancelOrderDocument,
    variables: {
      id: action.orderId,
      justification: action.justification ?? '',
      offline: true,
    },
  });
};

export type FlushResult = {
  sent: number;
  rejected: string[];
  stoppedOffline: boolean;
};

/**
 * Sends the queue in order. The server accepts or rejects each action; a
 * rejected action leaves the queue (the server already notified the user).
 * A connection error stops the run, keeping the rest for later.
 */
export const flushOutbox = async (
  client: ApolloClient,
  db: OfflineDb,
  branchId: string,
): Promise<FlushResult> => {
  const result: FlushResult = { sent: 0, rejected: [], stoppedOffline: false };
  const actions = await db.outbox
    .orderBy('seq')
    .filter((a) => a.branchId === branchId)
    .toArray();
  for (const action of actions) {
    try {
      await send(client, action);
      if (action.seq) await db.outbox.delete(action.seq);
      result.sent += 1;
    } catch (error) {
      if (CombinedGraphQLErrors.is(error)) {
        const message = error.errors[0]?.message ?? 'Ação recusada.';
        result.rejected.push(message);
        if (action.seq) await db.outbox.delete(action.seq);
        continue;
      }
      result.stoppedOffline = true;
      break;
    }
  }
  return result;
};
