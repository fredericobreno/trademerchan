import { useQuery } from '@apollo/client/react';
import { Link, useParams } from 'react-router';
import { LEDGER_TYPE_LABEL, type LedgerType } from 'shared';
import { StockHistoryDocument, StockItemDocument } from 'shared/web';
import { PageHeader, Stat } from '@/components/common';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatSigned } from '@/lib/format';
import { cn } from '@/lib/utils';

export const StockHistoryPage = () => {
  const { productId = '' } = useParams();
  const { data: item } = useQuery(StockItemDocument, {
    variables: { productId },
  });
  const { data, fetchMore } = useQuery(StockHistoryDocument, {
    variables: { productId, first: 50 },
  });
  const stock = item?.stockItem;
  const page = data?.stockHistory;

  return (
    <>
      <PageHeader
        title={stock?.product.name ?? 'Histórico'}
        description={
          <Link to="/estoque" className="hover:underline">
            ← Estoque
          </Link>
        }
      />
      {stock ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          <Stat label="Saldo" value={stock.onHand ?? 0} />
          <Stat label="Reservado" value={stock.reserved ?? 0} />
          <Stat label="Disponível" value={stock.available} />
          <Stat label="Endereço" value={stock.location || '—'} />
        </div>
      ) : null}
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Movimentação</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="text-right">Reservado</TableHead>
              <TableHead className="hidden md:table-cell">Detalhe</TableHead>
              <TableHead className="hidden sm:table-cell">Por</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page?.nodes.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="whitespace-nowrap text-xs">
                  {formatDateTime(e.createdAt)}
                </TableCell>
                <TableCell>{LEDGER_TYPE_LABEL[e.type as LedgerType]}</TableCell>
                <TableCell className="text-right tabular-nums">
                  <span className={cn(e.onHandDelta < 0 && 'text-destructive')}>
                    {e.onHandDelta ? formatSigned(e.onHandDelta) : '—'}
                  </span>
                  <span className="ml-1 text-xs text-muted-foreground">
                    → {e.onHandAfter}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {e.reservedDelta ? formatSigned(e.reservedDelta) : '—'}
                  <span className="ml-1 text-xs text-muted-foreground">
                    → {e.reservedAfter}
                  </span>
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">
                  {[
                    e.orderNumber ? `Pedido #${e.orderNumber}` : null,
                    e.reasonName,
                    e.note,
                  ]
                    .filter(Boolean)
                    .join(' — ') || '—'}
                </TableCell>
                <TableCell className="hidden text-sm sm:table-cell">
                  {e.actorName}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {page?.pageInfo.hasNextPage ? (
        <Button
          variant="outline"
          className="mt-4"
          onClick={() =>
            void fetchMore({
              variables: { after: page.pageInfo.endCursor },
              updateQuery: (prev, { fetchMoreResult }) => ({
                stockHistory: {
                  ...fetchMoreResult.stockHistory,
                  nodes: [
                    ...prev.stockHistory.nodes,
                    ...fetchMoreResult.stockHistory.nodes,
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
  );
};
