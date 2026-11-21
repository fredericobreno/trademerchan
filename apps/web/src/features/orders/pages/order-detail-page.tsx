import { useMutation, useQuery } from '@apollo/client/react';
import { PencilIcon, PrinterIcon, Undo2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  canCancel,
  ORDER_STATUS_LABEL,
  type OrderStatus,
  roleAtLeast,
} from 'shared';
import {
  AdvanceOrderDocument,
  ApproveOrderDocument,
  CancelOrderDocument,
  type OrderDetailFragment,
  OrderDocument,
  RejectOrderDocument,
  ReturnOrderDocument,
  UndoOrderStatusDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { PageHeader, RuleNote, StatusBadge } from '@/components/common';
import { ReasonDialog } from '@/components/reason-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { errorMessage } from '@/lib/graphql-errors';
import { cn } from '@/lib/utils';
import { orderOutbox } from '../outbox-slot';

const useRun = () => async (fn: () => Promise<unknown>, success: string) => {
  try {
    await fn();
    toast.success(success);
    return true;
  } catch (err) {
    toast.error(errorMessage(err));
    return false;
  }
};

export const OrderDetailPage = () => {
  const { id = '' } = useParams();
  const session = useSession();
  const { data, loading } = useQuery(OrderDocument, { variables: { id } });
  const order = data?.order;
  const backOffice = session.role
    ? roleAtLeast(session.role, 'BACK_OFFICE')
    : false;
  if (loading && !order)
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (!order) return <p>Pedido não encontrado.</p>;
  const status = order.status as OrderStatus;
  const approving = backOffice && status === 'AWAITING_APPROVAL';

  return (
    <>
      <PageHeader
        title={`Pedido #${order.number}`}
        description={
          <Link to="/pedidos" className="hover:underline">
            ← Pedidos
          </Link>
        }
        actions={<StatusBadge status={status} />}
      />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{order.client.name}</CardTitle>
              <CardDescription>
                {formatDateTime(order.createdAt)} · vendedor{' '}
                {order.operatorName}
                {order.offline ? ' · criado offline' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {!order.client.active ? (
                <RuleNote>
                  Cliente desativado: o pedido fica aguardando até o cliente ser
                  reativado, ou ser reprovado ou cancelado.
                </RuleNote>
              ) : null}
              {order.note ? (
                <p className="text-sm">Obs.: {order.note}</p>
              ) : null}
            </CardContent>
          </Card>
          {approving ? (
            <ApprovalPanel order={order} />
          ) : (
            <ItemsTable order={order} backOffice={backOffice} />
          )}
        </div>
        <div className="flex flex-col gap-6">
          <Actions
            order={order}
            backOffice={backOffice}
            isOwner={order.operatorId === session.me?.id}
          />
          <Card>
            <CardHeader>
              <CardTitle>Histórico</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-3">
                {order.history.map((h) => (
                  <li key={h.id} className="text-sm">
                    <p className="font-medium">
                      {ORDER_STATUS_LABEL[h.toStatus as OrderStatus]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(h.createdAt)} · {h.actorName}
                    </p>
                    {h.justification ? (
                      <p className="text-xs">{h.justification}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
};

const ItemsTable = ({
  order,
  backOffice,
}: {
  order: OrderDetailFragment;
  backOffice: boolean;
}) => {
  const approved = order.items.some((i) => i.approvedQuantity !== null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Itens</CardTitle>
        <CardDescription>{order.totalUnits} unidades</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              {backOffice ? (
                <TableHead className="hidden sm:table-cell">Endereço</TableHead>
              ) : null}
              <TableHead className="text-right">Pedido</TableHead>
              {approved ? (
                <TableHead className="text-right">Aprovado</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((i) => (
              <TableRow key={i.id}>
                <TableCell>
                  <p className="font-medium">{i.productName}</p>
                  {i.unavailable && i.approvedQuantity === null ? (
                    <Badge
                      variant="outline"
                      className="mt-1 text-amber-700 dark:text-amber-300"
                    >
                      Indisponível por falta de estoque
                    </Badge>
                  ) : null}
                </TableCell>
                {backOffice ? (
                  <TableCell className="hidden font-mono text-xs sm:table-cell">
                    {i.location ?? '—'}
                  </TableCell>
                ) : null}
                <TableCell className="text-right tabular-nums">
                  {i.quantity}
                </TableCell>
                {approved ? (
                  <TableCell
                    className={cn(
                      'text-right font-semibold tabular-nums',
                      (i.approvedQuantity ?? 0) < i.quantity &&
                        'text-amber-600 dark:text-amber-400',
                    )}
                  >
                    {i.approvedQuantity ?? 0}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

/** Per-item approved quantities; unavailable items start at 0. */
const ApprovalPanel = ({ order }: { order: OrderDetailFragment }) => {
  const run = useRun();
  const [approve, { loading }] = useMutation(ApproveOrderDocument);
  const [qty, setQty] = useState<Record<string, number>>({});
  useEffect(() => {
    setQty(
      Object.fromEntries(
        order.items.map((i) => [
          i.productId,
          i.unavailable || !i.productActive ? 0 : i.quantity,
        ]),
      ),
    );
  }, [order.items]);
  const anyApproved = Object.values(qty).some((q) => q > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aprovar itens</CardTitle>
        <CardDescription>
          Reduza a quantidade de um item ou aprove 0 para não entregá-lo. O que
          não for aprovado libera a reserva.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead className="hidden sm:table-cell">Endereço</TableHead>
              <TableHead className="text-right">Pedido</TableHead>
              <TableHead className="w-28 text-right">Aprovar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((i) => (
              <TableRow key={i.id}>
                <TableCell>
                  <p className="font-medium">{i.productName}</p>
                  {i.unavailable ? (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Indisponível na sincronização · disponível agora:{' '}
                      {i.available ?? 0}
                    </p>
                  ) : null}
                  {!i.productActive ? (
                    <p className="text-xs text-destructive">
                      Produto desativado: aprove 0.
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="hidden font-mono text-xs sm:table-cell">
                  {i.location ?? '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {i.quantity}
                </TableCell>
                <TableCell className="text-right">
                  <input
                    aria-label={`Aprovar ${i.productName}`}
                    inputMode="numeric"
                    className="h-8 w-20 rounded-md border bg-transparent px-2 text-right tabular-nums"
                    value={qty[i.productId] ?? 0}
                    onChange={(e) =>
                      setQty((q) => ({
                        ...q,
                        [i.productId]: Math.min(
                          i.quantity,
                          Number(e.target.value.replace(/\D/g, '')),
                        ),
                      }))
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Button
          disabled={loading || !anyApproved || !order.client.active}
          onClick={() =>
            void run(
              () =>
                approve({
                  variables: {
                    id: order.id,
                    items: order.items.map((i) => ({
                      productId: i.productId,
                      approvedQuantity: qty[i.productId] ?? 0,
                    })),
                  },
                }),
              'Pedido aprovado. O estoque foi baixado.',
            )
          }
        >
          Aprovar pedido
        </Button>
        {!anyApproved ? (
          <p className="text-xs text-muted-foreground">
            Aprove pelo menos 1 item. Para recusar o pedido inteiro, reprove.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};

const Actions = ({
  order,
  backOffice,
  isOwner,
}: {
  order: OrderDetailFragment;
  backOffice: boolean;
  isOwner: boolean;
}) => {
  const navigate = useNavigate();
  const run = useRun();
  const offline = orderOutbox.useOffline();
  const [cancel] = useMutation(CancelOrderDocument);
  const [reject] = useMutation(RejectOrderDocument);
  const [advance] = useMutation(AdvanceOrderDocument);
  const [returnOrder] = useMutation(ReturnOrderDocument);
  const [undo] = useMutation(UndoOrderStatusDocument);
  const status = order.status as OrderStatus;
  const awaiting = status === 'AWAITING_APPROVAL';
  const canCancelHere = backOffice ? canCancel(status) : isOwner && awaiting;
  const canUndo =
    backOffice && (status === 'PICKING' || status === 'IN_TRANSIT');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ações</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {isOwner && awaiting ? (
          <Button variant="outline" asChild>
            <Link to={`/pedidos/${order.id}/editar`}>
              <PencilIcon data-icon="inline-start" />
              Editar pedido
            </Link>
          </Button>
        ) : null}
        {backOffice && awaiting ? (
          <ReasonDialog
            title={`Reprovar o pedido #${order.number}?`}
            description="A reserva é liberada. O pedido reprovado não pode ser editado nem reenviado."
            label="Motivo"
            confirmLabel="Reprovar"
            onConfirm={(reason) =>
              run(
                () => reject({ variables: { id: order.id, reason } }),
                'Pedido reprovado.',
              )
            }
            trigger={<Button variant="outline">Reprovar</Button>}
          />
        ) : null}
        {backOffice && (status === 'PICKING' || status === 'IN_TRANSIT') ? (
          <>
            <Button asChild variant="outline">
              <Link to={`/pedidos/${order.id}/separacao`}>
                <PrinterIcon data-icon="inline-start" />
                Lista de separação
              </Link>
            </Button>
            <Button
              onClick={() =>
                void run(
                  () => advance({ variables: { id: order.id } }),
                  status === 'PICKING'
                    ? 'Pedido em trânsito.'
                    : 'Pedido entregue.',
                )
              }
            >
              {status === 'PICKING' ? 'Marcar em trânsito' : 'Marcar entregue'}
            </Button>
          </>
        ) : null}
        {backOffice && status === 'IN_TRANSIT' ? (
          <ReasonDialog
            title="Registrar retorno?"
            description="O cliente recusou o pedido inteiro. Os produtos voltam ao estoque."
            label="Justificativa"
            confirmLabel="Registrar retorno"
            onConfirm={(justification) =>
              run(
                () =>
                  returnOrder({ variables: { id: order.id, justification } }),
                'Retorno registrado. Produtos devolvidos ao estoque.',
              )
            }
            trigger={
              <Button variant="outline">Cliente recusou (retorno)</Button>
            }
          />
        ) : null}
        {canUndo ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost">
                <Undo2Icon data-icon="inline-start" />
                Voltar um passo
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Voltar o pedido para o passo anterior?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {status === 'PICKING'
                    ? 'A baixa é desfeita e as quantidades aprovadas voltam a ficar reservadas. Itens não aprovados saem do pedido.'
                    : 'O pedido volta para Em separação.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    void run(
                      () => undo({ variables: { id: order.id } }),
                      'Status desfeito.',
                    )
                  }
                >
                  Voltar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
        {canCancelHere ? (
          <ReasonDialog
            title={`Cancelar o pedido #${order.number}?`}
            description={
              awaiting
                ? 'A reserva é liberada na hora.'
                : 'Os produtos aprovados voltam ao estoque na hora.'
            }
            label="Justificativa"
            confirmLabel="Cancelar pedido"
            onConfirm={async (justification) => {
              if (offline) {
                const ok = await run(
                  () => orderOutbox.cancel(order.id, justification),
                  'Cancelamento salvo no aparelho. Será enviado quando a conexão voltar.',
                );
                if (ok) navigate('/pedidos');
                return ok;
              }
              return run(
                () => cancel({ variables: { id: order.id, justification } }),
                'Pedido cancelado.',
              );
            }}
            trigger={
              <Button variant="ghost" className="text-destructive">
                Cancelar pedido
              </Button>
            }
          />
        ) : null}
        {!isOwner && !backOffice ? (
          <p className="text-sm text-muted-foreground">Somente leitura.</p>
        ) : null}
      </CardContent>
    </Card>
  );
};
