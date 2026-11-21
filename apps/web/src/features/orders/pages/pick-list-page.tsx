import { useQuery } from '@apollo/client/react';
import { PrinterIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ClientDocument, OrderDocument } from 'shared/web';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSession } from '@/features/auth';
import { formatCep, formatDate } from '@/lib/format';

/** Printable pick list: approved items sorted by stock location. */
export const PickListPage = () => {
  const { id = '' } = useParams();
  const session = useSession();
  const { data } = useQuery(OrderDocument, { variables: { id } });
  const order = data?.order;
  const { data: clientData } = useQuery(ClientDocument, {
    variables: { id: order?.client.id ?? '' },
    skip: !order,
  });
  if (!order) return null;
  const client = clientData?.client;
  const branch = session.branches.find((b) => b.id === session.branchId);
  const items = order.items
    .filter((i) => (i.approvedQuantity ?? 0) > 0)
    .sort((a, b) => (a.location ?? '~').localeCompare(b.location ?? '~'));

  return (
    <div className="mx-auto max-w-3xl bg-background p-8 text-foreground print:max-w-none print:p-0">
      <div className="mb-6 flex items-start justify-between gap-4 print:hidden">
        <Button asChild variant="outline">
          <Link to={`/pedidos/${order.id}`}>← Voltar</Link>
        </Button>
        <Button onClick={() => window.print()}>
          <PrinterIcon data-icon="inline-start" />
          Imprimir
        </Button>
      </div>
      <h1 className="text-2xl font-semibold">
        Lista de separação — Pedido #{order.number}
      </h1>
      <p className="text-sm text-muted-foreground">
        Filial {branch?.name} · {formatDate(order.createdAt)} · vendedor{' '}
        {order.operatorName}
      </p>
      <div className="my-6 rounded-lg border p-4 text-sm">
        <p className="font-medium">{client?.legalName ?? order.client.name}</p>
        {client ? (
          <p>
            {[client.street, client.number, client.complement]
              .filter(Boolean)
              .join(', ')}
            {client.district ? ` — ${client.district}` : ''}
            {client.city ? `, ${client.city}/${client.state ?? ''}` : ''}
            {client.zipCode ? ` · CEP ${formatCep(client.zipCode)}` : ''}
          </p>
        ) : null}
        {order.note ? <p className="mt-2">Obs.: {order.note}</p> : null}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10" />
            <TableHead>Endereço</TableHead>
            <TableHead>Código</TableHead>
            <TableHead>Produto</TableHead>
            <TableHead className="text-right">Qtd.</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((i) => (
            <TableRow key={i.id}>
              <TableCell>
                <Checkbox aria-label="Separado" />
              </TableCell>
              <TableCell className="font-mono font-semibold">
                {i.location || '—'}
              </TableCell>
              <TableCell className="tabular-nums">{i.productCode}</TableCell>
              <TableCell>{i.productName}</TableCell>
              <TableCell className="text-right text-lg font-semibold tabular-nums">
                {i.approvedQuantity}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-8 text-sm text-muted-foreground">
        Separado por: ______________________ Conferido por:
        ______________________
      </p>
    </div>
  );
};
