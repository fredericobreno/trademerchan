import { CloudOffIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useSync } from '../sync-provider';

export const OfflineBanner = () => {
  const { online } = useSync();
  if (online) return null;
  return (
    <div className="border-b bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      Você está offline. Pedidos criados, editados ou cancelados ficam no
      aparelho e são enviados quando a conexão voltar.
    </div>
  );
};

export const OfflineBadge = () => {
  const { online, pending, branchId } = useSync();
  const count = pending.filter((a) => a.branchId === branchId).length;
  if (online && count === 0) return null;
  return (
    <Badge variant="outline" className="gap-1">
      <CloudOffIcon className="size-3" />
      {online ? '' : 'Offline'}
      {count > 0 ? `${online ? '' : ' · '}${count} pendente(s)` : ''}
    </Badge>
  );
};
