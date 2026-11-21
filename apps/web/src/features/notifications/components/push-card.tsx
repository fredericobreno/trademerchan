import { useApolloClient } from '@apollo/client/react';
import { BellRingIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/graphql-errors';
import {
  currentPushSubscription,
  enablePush,
  needsInstallForPush,
  pushSupported,
} from '../push';

/** Offers to turn on push on this device when it is not on yet. */
export const PushCard = () => {
  const client = useApolloClient();
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  useEffect(() => {
    void currentPushSubscription().then((s) => setSubscribed(Boolean(s)));
  }, []);
  if (subscribed !== false || !pushSupported()) return null;
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
      <BellRingIcon className="size-5 shrink-0 text-primary" />
      <p className="flex-1 text-sm">
        {needsInstallForPush()
          ? 'No iPhone, as notificações chegam só com o app instalado na tela de início (iOS 16.4+).'
          : 'Receba as notificações neste aparelho, mesmo com o app fechado.'}
      </p>
      {needsInstallForPush() ? null : (
        <Button
          size="sm"
          onClick={async () => {
            try {
              await enablePush(client);
              setSubscribed(true);
              toast.success('Notificações ativadas neste aparelho.');
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
        >
          Ativar notificações
        </Button>
      )}
    </div>
  );
};
