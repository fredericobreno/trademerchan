import type { ApolloClient } from '@apollo/client';
import { SubscribePushDocument, VapidPublicKeyDocument } from 'shared/web';
import { getAccessToken } from '@/lib/access-token';

export const pushSupported = () =>
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

/** iOS only delivers web push to the app installed on the home screen. */
export const needsInstallForPush = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) &&
  !window.matchMedia('(display-mode: standalone)').matches;

const toUint8 = (base64: string) => {
  const padded = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`
    .replaceAll('-', '+')
    .replaceAll('_', '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

export const currentPushSubscription = async () => {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
};

/** Asks permission, subscribes this device and registers it in the API. */
export const enablePush = async (client: ApolloClient) => {
  if (!pushSupported())
    throw new Error('Este navegador não recebe notificações push.');
  const { data } = await client.query({
    query: VapidPublicKeyDocument,
    fetchPolicy: 'network-only',
  });
  const key = data?.vapidPublicKey;
  if (!key) throw new Error('As notificações push não estão configuradas.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw new Error('Permissão de notificação negada.');
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toUint8(key),
    }));
  const json = subscription.toJSON() as {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };
  await client.mutate({
    mutation: SubscribePushDocument,
    variables: {
      input: {
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
    },
  });
};

/** On logout the device stops receiving the user's notifications. */
export const disablePushOnLogout = async () => {
  const subscription = await currentPushSubscription();
  if (!subscription) return true;
  const token = getAccessToken();
  if (token && navigator.onLine) {
    await fetch('/graphql', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        query: 'mutation ($e: String!) { unsubscribePush(endpoint: $e) }',
        variables: { e: subscription.endpoint },
      }),
    }).catch((error: unknown) =>
      console.error('Push unsubscribe failed', error),
    );
  }
  await subscription.unsubscribe();
  return true;
};
