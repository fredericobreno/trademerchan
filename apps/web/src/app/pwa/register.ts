import { toast } from 'sonner';
import { Workbox } from 'workbox-window';

/** Registers the service worker and offers updates with a toast. */
export const registerServiceWorker = () => {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const wb = new Workbox('/sw.js', { type: 'module' });
  wb.addEventListener('waiting', () => {
    toast('Nova versão disponível.', {
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: 'Atualizar',
        onClick: () => {
          wb.addEventListener('controlling', () => window.location.reload());
          wb.messageSkipWaiting();
        },
      },
    });
  });
  wb.register().catch((error: unknown) => {
    console.error('Service worker registration failed', error);
  });
};

/** Asks the browser not to evict offline data (IndexedDB). */
export const requestPersistentStorage = async () => {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
};
