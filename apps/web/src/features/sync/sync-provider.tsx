import { useApolloClient } from '@apollo/client/react';
import { liveQuery } from 'dexie';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { OrdersDocument } from 'shared/web';
import { toast } from 'sonner';
import { requestPersistentStorage } from '@/app/pwa/register';
import { useSession } from '@/features/auth';
import { useOnline } from '@/lib/online';
import { type OfflineDb, type OutboxAction, offlineDb } from './db';
import { flushOutbox } from './outbox';
import { syncScope } from './scope';
import { syncDown } from './sync-down';

const SYNC_EVERY_MS = 5 * 60 * 1000;
const RETRY_MS = 3000;

type SyncState = {
  db: OfflineDb | null;
  branchId: string | null;
  pending: OutboxAction[];
  online: boolean;
};

const SyncContext = createContext<SyncState>({
  db: null,
  branchId: null,
  pending: [],
  online: true,
});

export const useSync = () => useContext(SyncContext);

/**
 * Keeps the offline copy of the branch fresh and sends the outbox when the
 * app opens, when the connection comes back and periodically.
 */
export const SyncProvider = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const client = useApolloClient();
  const online = useOnline();
  const userId = session.me?.id ?? null;
  const branchId = session.branchId;
  const db = userId && !session.platform ? offlineDb(userId) : null;
  const [pending, setPending] = useState<OutboxAction[]>([]);
  const running = useRef(false);
  const retry = useRef<number | undefined>(undefined);
  syncScope.userId = db ? userId : null;
  syncScope.branchId = branchId;

  useEffect(() => {
    if (!db) {
      setPending([]);
      return;
    }
    const sub = liveQuery(() => db.outbox.orderBy('seq').toArray()).subscribe({
      next: setPending,
      error: (error: unknown) => console.error('Outbox read failed', error),
    });
    return () => sub.unsubscribe();
  }, [db]);

  const run = useCallback(async (): Promise<void> => {
    window.clearTimeout(retry.current);
    if (!db || !branchId || !navigator.onLine || running.current) return;
    running.current = true;
    try {
      const flushed = await flushOutbox(client, db, branchId);
      if (flushed.sent > 0) {
        toast.success(
          `${flushed.sent} ação(ões) feitas offline foram enviadas.`,
        );
        await client.refetchQueries({ include: [OrdersDocument] });
      }
      // Rejections are shown by the Apollo error link.
      if (flushed.stoppedOffline) {
        // The connection is often still settling right after `online`.
        retry.current = window.setTimeout(() => void run(), RETRY_MS);
        return;
      }
      await syncDown(client, db, branchId);
    } catch (error) {
      console.error('Sync failed', error);
    } finally {
      running.current = false;
    }
  }, [client, db, branchId]);

  useEffect(() => {
    if (session.status !== 'authenticated' || !online) return;
    void run();
    const timer = window.setInterval(() => void run(), SYNC_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [session.status, online, run]);

  useEffect(() => {
    if (session.status === 'authenticated' && session.role === 'OPERATOR') {
      void requestPersistentStorage();
    }
  }, [session.status, session.role]);

  return (
    <SyncContext.Provider value={{ db, branchId, pending, online }}>
      {children}
    </SyncContext.Provider>
  );
};
