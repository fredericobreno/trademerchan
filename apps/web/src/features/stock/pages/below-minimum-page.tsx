import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router';
import { StockDocument } from 'shared/web';
import { PageHeader } from '@/components/common';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export const BelowMinimumPage = () => {
  const { data } = useQuery(StockDocument, {
    variables: { belowMinimum: true },
  });
  const items = data?.stock ?? [];
  return (
    <>
      <PageHeader
        title="Abaixo do mínimo"
        description="Produtos com quantidade disponível menor que o estoque mínimo da filial."
      />
      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Tudo acima do mínimo</EmptyTitle>
            <EmptyDescription>
              Nenhum produto abaixo do mínimo nesta filial.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Código</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead className="text-right">Disponível</TableHead>
                <TableHead className="text-right">Mínimo</TableHead>
                <TableHead className="text-right">Faltam</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((i) => (
                <TableRow key={i.product.id}>
                  <TableCell className="tabular-nums">
                    {i.product.code}
                  </TableCell>
                  <TableCell>
                    <Link
                      to={`/estoque/${i.product.id}`}
                      className="font-medium hover:underline"
                    >
                      {i.product.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {i.available}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {i.minimum}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {i.minimum - i.available}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
};
