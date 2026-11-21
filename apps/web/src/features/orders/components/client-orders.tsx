import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router';
import type { OrderStatus } from 'shared';
import { ClientOrdersDocument } from 'shared/web';
import { StatusBadge } from '@/components/common';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useSession } from '@/features/auth';
import { formatDate } from '@/lib/format';

/**
 * Client order history (every operator). An OPERATOR opens only their own
 * orders; the others show their items here, read-only.
 */
export const ClientOrders = ({ clientId }: { clientId: string }) => {
  const session = useSession();
  const { data } = useQuery(ClientOrdersDocument, {
    variables: { clientId, first: 30 },
  });
  const orders = data?.clientOrders.nodes ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Histórico de pedidos</CardTitle>
        <CardDescription>
          Todos os pedidos deste cliente na filial.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum pedido ainda.</p>
        ) : null}
        {orders.map((o) => {
          const canOpen =
            session.role !== 'OPERATOR' || o.operatorId === session.me?.id;
          const title = (
            <span className="flex items-center gap-2">
              <span className="font-semibold">#{o.number}</span>
              <StatusBadge status={o.status as OrderStatus} />
              <span className="ml-auto text-xs text-muted-foreground">
                {formatDate(o.createdAt)}
              </span>
            </span>
          );
          return (
            <div key={o.id} className="rounded-lg border p-3">
              {canOpen ? (
                <Link to={`/pedidos/${o.id}`} className="block hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                {o.operatorName} ·{' '}
                {o.items
                  .map(
                    (i) =>
                      `${i.approvedQuantity ?? i.quantity}× ${i.productName}`,
                  )
                  .join(', ')}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
