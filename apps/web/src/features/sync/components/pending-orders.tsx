import { CloudUploadIcon } from 'lucide-react';
import { RuleNote } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/format';
import { useSync } from '../sync-provider';

const LABEL = {
  create: 'Pedido novo',
  update: 'Edição',
  cancel: 'Cancelamento',
} as const;

/** Orders and changes made offline, waiting to be sent. */
export const PendingOrders = () => {
  const { pending, branchId, online } = useSync();
  const mine = pending.filter((a) => a.branchId === branchId);
  if (mine.length === 0 && online) return null;
  return (
    <div className="mb-4 flex flex-col gap-2">
      {!online ? (
        <RuleNote>
          "Meus pedidos" precisa de conexão. Abaixo, o que está salvo no
          aparelho esperando para ser enviado.
        </RuleNote>
      ) : null}
      {mine.map((a) => (
        <div
          key={a.seq}
          className="flex items-center gap-3 rounded-xl border border-dashed p-3"
        >
          <CloudUploadIcon className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium">{LABEL[a.kind]}</span>
              <Badge variant="outline">Aguardando envio</Badge>
            </div>
            <p className="truncate text-sm">
              {a.clientName ?? `Pedido ${a.orderId.slice(0, 8)}`}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(a.createdAt)}
              {a.items
                ? ` · ${a.items.reduce((s, i) => s + i.quantity, 0)} un.`
                : ''}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};
