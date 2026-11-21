import { useMutation, useQuery } from '@apollo/client/react';
import {
  CheckIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  StoreIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  CreateOrderDocument,
  OrderDocument,
  UpdateOrderDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { PageHeader, RuleNote } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import { Textarea } from '@/components/ui/textarea';
import { useSession } from '@/features/auth';
import { errorMessage } from '@/lib/graphql-errors';
import { cn } from '@/lib/utils';
import { orderFormSource } from '../order-form-data';
import { orderOutbox } from '../outbox-slot';

const matches = (text: string, query: string) =>
  text.toLowerCase().includes(query.trim().toLowerCase());

export const OrderFormPage = () => {
  const { id } = useParams();
  const session = useSession();
  const navigate = useNavigate();
  const offline = orderOutbox.useOffline();
  const { clients, products, loading } = orderFormSource.useData();
  // Offline, an order opened before going offline still comes from the cache.
  const { data: existing } = useQuery(OrderDocument, {
    variables: { id: id ?? '' },
    skip: !id,
    fetchPolicy: offline ? 'cache-only' : 'cache-and-network',
  });
  const editing = existing?.order;
  const [create, { loading: creating }] = useMutation(CreateOrderDocument);
  const [update, { loading: updating }] = useMutation(UpdateOrderDocument);

  const [clientId, setClientId] = useState('');
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [clientQuery, setClientQuery] = useState('');
  const [productQuery, setProductQuery] = useState('');

  useEffect(() => {
    if (!editing) return;
    setClientId(editing.client.id);
    setNote(editing.note ?? '');
    setQtys(
      Object.fromEntries(editing.items.map((i) => [i.productId, i.quantity])),
    );
  }, [editing]);

  /** Units this order already holds count as available for it. */
  const own = (productId: string) =>
    editing?.items.find((i) => i.productId === productId && !i.unavailable)
      ?.quantity ?? 0;

  const items = useMemo(
    () =>
      Object.entries(qtys)
        .filter(([, q]) => q > 0)
        .map(([productId, quantity]) => ({ productId, quantity })),
    [qtys],
  );
  const totalUnits = items.reduce((s, i) => s + i.quantity, 0);
  const client =
    clients.find((c) => c.id === clientId) ??
    (editing
      ? {
          id: editing.client.id,
          name: editing.client.name,
          code: editing.client.code,
          place: '',
        }
      : undefined);
  const setQty = (productId: string, qty: number) =>
    setQtys((q) => ({ ...q, [productId]: Math.max(0, qty) }));

  const submit = async () => {
    try {
      if (offline) {
        await orderOutbox.save({ id, clientId, note: note || null, items });
        toast.success(
          id
            ? 'Edição salva no aparelho. Será enviada quando a conexão voltar.'
            : 'Pedido salvo no aparelho. Ele recebe número e reserva o estoque ao sincronizar.',
        );
        navigate('/pedidos');
        return;
      }
      if (editing) {
        await update({
          variables: { id: editing.id, input: { note: note || null, items } },
        });
        toast.success('Pedido atualizado.');
        navigate(`/pedidos/${editing.id}`);
        return;
      }
      const res = await create({
        variables: {
          input: {
            id: crypto.randomUUID(),
            clientId,
            note: note || null,
            items,
          },
        },
      });
      toast.success('Pedido enviado. O estoque foi reservado.');
      navigate(res.data ? `/pedidos/${res.data.createOrder.id}` : '/pedidos');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const visibleClients = editing
    ? []
    : clients.filter((c) => matches(`${c.code} ${c.name}`, clientQuery));
  const visibleProducts = products.filter((p) =>
    matches(`${p.code} ${p.name} ${p.brandName}`, productQuery),
  );

  return (
    <div className="pb-28">
      <PageHeader
        title={
          id
            ? `Editar pedido${editing ? ` #${editing.number}` : ''}`
            : 'Novo pedido'
        }
        description="Escolha 1 cliente e os produtos. Quantidades em unidades, sem preço."
      />
      {offline ? (
        <div className="mb-4">
          <RuleNote>
            Offline: o disponível mostrado é o da última sincronização. Itens
            sem estoque ao sincronizar ficam no pedido como "indisponível".
          </RuleNote>
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <CardTitle>1. Cliente</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {editing ? (
              <div className="flex items-center gap-3 rounded-lg border border-primary bg-primary/5 p-3">
                <StoreIcon className="size-4 text-muted-foreground" />
                <p className="font-medium">{editing.client.name}</p>
              </div>
            ) : (
              <>
                <InputGroup>
                  <InputGroupAddon>
                    <SearchIcon />
                  </InputGroupAddon>
                  <InputGroupInput
                    placeholder="Buscar por nome ou código"
                    value={clientQuery}
                    onChange={(e) => setClientQuery(e.target.value)}
                  />
                </InputGroup>
                <div className="flex max-h-80 flex-col gap-1 overflow-auto">
                  {loading && clients.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Carregando…</p>
                  ) : null}
                  {visibleClients.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      aria-label={c.name}
                      aria-pressed={clientId === c.id}
                      onClick={() => setClientId(c.id)}
                      className={cn(
                        'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted',
                        clientId === c.id && 'border-primary bg-primary/5',
                      )}
                    >
                      <StoreIcon className="size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.code}
                          {c.place ? ` · ${c.place}` : ''}
                        </p>
                      </div>
                      {clientId === c.id ? (
                        <CheckIcon className="size-4 text-primary" />
                      ) : null}
                    </button>
                  ))}
                </div>
              </>
            )}
            {client && !offline ? (
              <Link
                to={`/clientes/${client.id}`}
                className="text-xs text-primary hover:underline"
              >
                Ver histórico de pedidos deste cliente
              </Link>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>2. Produtos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Buscar produto ou marca"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
              />
            </InputGroup>
            <div className="flex flex-col divide-y rounded-lg border">
              {visibleProducts.map((p) => {
                const qty = qtys[p.id] ?? 0;
                const avail = p.available + own(p.id);
                const over = qty > avail;
                return (
                  <div key={p.id} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p
                        className={cn(
                          'text-xs text-muted-foreground',
                          avail <= 0 && 'text-destructive',
                          over && 'text-amber-600 dark:text-amber-400',
                        )}
                      >
                        {p.code} · {avail} disponíveis
                        {over && !offline ? ' · acima do disponível' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Diminuir ${p.name}`}
                        disabled={qty === 0}
                        onClick={() => setQty(p.id, qty - 1)}
                      >
                        <MinusIcon />
                      </Button>
                      <input
                        aria-label={`Quantidade de ${p.name}`}
                        inputMode="numeric"
                        className="h-7 w-12 rounded-md border bg-transparent text-center text-sm tabular-nums"
                        value={qty}
                        onChange={(e) =>
                          setQty(
                            p.id,
                            Number(e.target.value.replace(/\D/g, '')),
                          )
                        }
                      />
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Aumentar ${p.name}`}
                        onClick={() => setQty(p.id, qty + 1)}
                      >
                        <PlusIcon />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            <Field>
              <FieldLabel htmlFor="note">Observação (opcional)</FieldLabel>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
              />
            </Field>
          </CardContent>
        </Card>
      </div>

      <div
        className={cn(
          'fixed inset-x-0 z-20 border-t bg-background/95 p-3 backdrop-blur md:bottom-0 md:left-(--sidebar-width)',
          session.role === 'OPERATOR' ? 'bottom-14' : 'bottom-0',
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">
              {client ? client.name : 'Escolha um cliente'}
            </p>
            <p className="text-xs text-muted-foreground">
              {items.length} produto(s) · {totalUnits} unidades
            </p>
          </div>
          {offline ? <Badge variant="outline">Offline</Badge> : null}
          <Button
            disabled={
              (!clientId && !editing) ||
              items.length === 0 ||
              creating ||
              updating
            }
            onClick={() => void submit()}
          >
            {id ? 'Salvar alterações' : 'Enviar pedido'}
          </Button>
        </div>
      </div>
    </div>
  );
};
