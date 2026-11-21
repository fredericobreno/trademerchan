import { useQuery, useSubscription } from '@apollo/client/react';
import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUSES,
  type OrderStatus,
  roleAtLeast,
} from 'shared';
import {
  OrderChangedDocument,
  OrderFilterOptionsDocument,
  OrdersDocument,
} from 'shared/web';
import { PageHeader, StatusBadge } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSession } from '@/features/auth';
import { formatDateTime } from '@/lib/format';
import { ordersListSlots } from '../slots';

const ALL = '__all__';

export const OrdersPage = () => {
  const session = useSession();
  const backOffice = session.role
    ? roleAtLeast(session.role, 'BACK_OFFICE')
    : false;
  const [status, setStatus] = useState(ALL);
  const [clientId, setClientId] = useState(ALL);
  const [operatorId, setOperatorId] = useState(ALL);
  const [number, setNumber] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const filter = {
    ...(status !== ALL ? { status: status as OrderStatus } : {}),
    ...(clientId !== ALL ? { clientId } : {}),
    ...(operatorId !== ALL ? { operatorId } : {}),
    ...(number ? { number: Number(number) } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const { data, loading, fetchMore, refetch } = useQuery(OrdersDocument, {
    variables: { filter, first: 50 },
  });
  // BACK_OFFICE: the list updates when an order is created or changes.
  useSubscription(OrderChangedDocument, {
    skip: !backOffice,
    onData: () => void refetch(),
  });
  const { data: options } = useQuery(OrderFilterOptionsDocument);
  const orders = data?.orders.nodes ?? [];
  const operators = useMemo(
    () => [
      ...new Map(orders.map((o) => [o.operatorId, o.operatorName])).entries(),
    ],
    [orders],
  );

  return (
    <>
      <PageHeader
        title={backOffice ? 'Pedidos' : 'Meus pedidos'}
        description={
          backOffice
            ? 'Pedidos da filial. A lista atualiza sozinha quando chega pedido novo.'
            : 'Seus pedidos nesta filial.'
        }
        actions={
          <Button asChild>
            <Link to="/pedidos/novo">
              <PlusIcon data-icon="inline-start" />
              Novo pedido
            </Link>
          </Button>
        }
      />
      {ordersListSlots.map((Slot, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static list
        <Slot key={i} />
      ))}
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os status</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {ORDER_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={clientId} onValueChange={setClientId}>
          <SelectTrigger aria-label="Cliente" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os clientes</SelectItem>
            {options?.clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.tradeName || c.legalName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {backOffice ? (
          <Select value={operatorId} onValueChange={setOperatorId}>
            <SelectTrigger aria-label="Vendedor" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos os vendedores</SelectItem>
              {operators.map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Input
          aria-label="Número"
          placeholder="Número"
          inputMode="numeric"
          value={number}
          onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))}
        />
        <Input
          aria-label="De"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          aria-label="Até"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>

      {!loading && orders.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Nenhum pedido</EmptyTitle>
            <EmptyDescription>
              Nenhum pedido encontrado com esses filtros.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="flex flex-col gap-2 md:hidden">
            {orders.map((o) => (
              <Link
                key={o.id}
                to={`/pedidos/${o.id}`}
                className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">#{o.number}</span>
                    <StatusBadge status={o.status as OrderStatus} />
                  </div>
                  <p className="truncate text-sm">{o.client.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(o.createdAt)} · {o.totalUnits} un.
                    {o.items.some((i) => i.unavailable)
                      ? ' · item indisponível'
                      : ''}
                  </p>
                </div>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Número</TableHead>
                  <TableHead>Cliente</TableHead>
                  {backOffice ? <TableHead>Vendedor</TableHead> : null}
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Unidades</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-semibold tabular-nums">
                      <Link to={`/pedidos/${o.id}`} className="hover:underline">
                        #{o.number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/pedidos/${o.id}`} className="hover:underline">
                        {o.client.name}
                      </Link>
                      {o.offline ? (
                        <Badge variant="outline" className="ml-2">
                          offline
                        </Badge>
                      ) : null}
                    </TableCell>
                    {backOffice ? (
                      <TableCell>{o.operatorName}</TableCell>
                    ) : null}
                    <TableCell className="text-sm">
                      {formatDateTime(o.createdAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {o.totalUnits}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status as OrderStatus} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {data?.orders.pageInfo.hasNextPage ? (
            <Button
              variant="outline"
              className="mt-4"
              onClick={() =>
                void fetchMore({
                  variables: { after: data.orders.pageInfo.endCursor },
                  updateQuery: (prev, { fetchMoreResult }) => ({
                    orders: {
                      ...fetchMoreResult.orders,
                      nodes: [
                        ...prev.orders.nodes,
                        ...fetchMoreResult.orders.nodes,
                      ],
                    },
                  }),
                })
              }
            >
              Carregar mais
            </Button>
          ) : null}
        </>
      )}
    </>
  );
};
