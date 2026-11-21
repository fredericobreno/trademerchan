import { useQuery } from '@apollo/client/react';
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  HistoryIcon,
  MapPinIcon,
  SearchIcon,
  TargetIcon,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { roleAtLeast } from 'shared';
import { StockDocument, type StockItemFieldsFragment } from 'shared/web';
import { PageHeader, ScopeBadge, Stat } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useSession } from '@/features/auth';
import { cn } from '@/lib/utils';
import { StockDialog, type StockDialogKind } from '../components/stock-dialog';

const IconAction = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </Button>
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

export const StockPage = () => {
  const session = useSession();
  const [search, setSearch] = useState('');
  const { data, loading } = useQuery(StockDocument, {
    variables: { search: search || null },
  });
  const [open, setOpen] = useState<{
    kind: StockDialogKind;
    item: StockItemFieldsFragment;
  } | null>(null);
  const canSetMin = session.role
    ? roleAtLeast(session.role, 'BRANCH_ADMIN')
    : false;
  const items = data?.stock ?? [];
  const below = items.filter((i) => i.belowMinimum).length;
  const zero = items.filter((i) => i.product.active && i.available <= 0).length;

  return (
    <>
      <PageHeader
        title="Estoque"
        description="Quantidades em unidades. Disponível = saldo − reservado por pedidos."
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat
          label="Produtos na filial"
          value={items.filter((i) => i.product.active).length}
        />
        <Stat
          label="Abaixo do mínimo"
          value={below}
          tone={below ? 'warning' : undefined}
          hint={
            <Link to="/estoque/abaixo-do-minimo" className="hover:underline">
              Ver lista
            </Link>
          }
        />
        <Stat
          label="Sem disponível"
          value={zero}
          tone={zero ? 'danger' : undefined}
        />
      </div>
      <InputGroup className="mb-4 sm:max-w-xs">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Buscar produto"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </InputGroup>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Código</TableHead>
              <TableHead>Produto</TableHead>
              <TableHead className="hidden md:table-cell">Endereço</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Reservado
              </TableHead>
              <TableHead className="text-right">Disponível</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Mínimo
              </TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !data ? (
              <TableRow>
                <TableCell colSpan={8} className="text-muted-foreground">
                  Carregando…
                </TableCell>
              </TableRow>
            ) : null}
            {items.map((i) => (
              <TableRow
                key={i.product.id}
                className={cn(!i.product.active && 'opacity-60')}
              >
                <TableCell className="tabular-nums">{i.product.code}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{i.product.name}</span>
                    {i.product.branchId ? (
                      <ScopeBadge branchName="própria" />
                    ) : null}
                    {!i.product.active ? (
                      <Badge variant="secondary">Inativo</Badge>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <code className="text-xs">{i.location || '—'}</code>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {i.onHand}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {i.reserved}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-right font-semibold tabular-nums',
                    i.belowMinimum && 'text-amber-600 dark:text-amber-400',
                    i.available <= 0 && 'text-destructive',
                  )}
                >
                  {i.available}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {i.minimum}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-0.5">
                    <IconAction
                      label="Entrada"
                      onClick={() => setOpen({ kind: 'entry', item: i })}
                    >
                      <ArrowDownToLineIcon />
                    </IconAction>
                    <IconAction
                      label="Saída manual"
                      onClick={() => setOpen({ kind: 'exit', item: i })}
                    >
                      <ArrowUpFromLineIcon />
                    </IconAction>
                    <IconAction
                      label="Endereço no estoque"
                      onClick={() => setOpen({ kind: 'location', item: i })}
                    >
                      <MapPinIcon />
                    </IconAction>
                    {canSetMin ? (
                      <IconAction
                        label="Estoque mínimo"
                        onClick={() => setOpen({ kind: 'min', item: i })}
                      >
                        <TargetIcon />
                      </IconAction>
                    ) : null}
                    <Button asChild variant="ghost" size="icon-sm">
                      <Link
                        to={`/estoque/${i.product.id}`}
                        aria-label="Histórico"
                      >
                        <HistoryIcon />
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {open ? (
        <StockDialog
          key={`${open.kind}-${open.item.product.id}`}
          kind={open.kind}
          item={open.item}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
};
