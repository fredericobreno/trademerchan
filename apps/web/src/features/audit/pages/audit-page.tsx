import { useQuery } from '@apollo/client/react';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import {
  AuditFilterOptionsDocument,
  AuditLogDocument,
  type AuditLogQuery,
} from 'shared/web';
import { PageHeader } from '@/components/common';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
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
import { formatDateTime } from '@/lib/format';

type Entry = AuditLogQuery['auditLog']['nodes'][number];

const ALL = '__all__';

export const AuditPage = () => {
  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState(ALL);
  const [entityType, setEntityType] = useState(ALL);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState<Entry | null>(null);
  const filter = {
    ...(search ? { search } : {}),
    ...(branchId !== ALL ? { branchId } : {}),
    ...(entityType !== ALL ? { entityType } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const { data, fetchMore } = useQuery(AuditLogDocument, {
    variables: { filter, first: 50 },
  });
  const { data: options } = useQuery(AuditFilterOptionsDocument);
  const page = data?.auditLog;

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Quem fez o quê na empresa. Movimentações de estoque ficam no histórico de cada produto."
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <InputGroup className="lg:col-span-2">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Buscar por pessoa ou descrição"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>
        <Select value={branchId} onValueChange={setBranchId}>
          <SelectTrigger aria-label="Filial" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas as filiais</SelectItem>
            {options?.branches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={entityType} onValueChange={setEntityType}>
          <SelectTrigger aria-label="Tipo" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os tipos</SelectItem>
            {options?.auditEntityTypes.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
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
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Quando</TableHead>
              <TableHead>Quem</TableHead>
              <TableHead className="hidden md:table-cell">Filial</TableHead>
              <TableHead>O quê</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page?.nodes.map((e) => (
              <TableRow
                key={e.id}
                className="cursor-pointer"
                onClick={() => setOpen(e)}
              >
                <TableCell className="whitespace-nowrap text-xs">
                  {formatDateTime(e.createdAt)}
                </TableCell>
                <TableCell className="text-sm">
                  {e.actorName}
                  {e.actorRole ? (
                    <p className="text-xs text-muted-foreground">
                      {e.actorRole}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">
                  {e.branchName ?? 'Empresa'}
                </TableCell>
                <TableCell className="text-sm">{e.summary}</TableCell>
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
                auditLog: {
                  ...fetchMoreResult.auditLog,
                  nodes: [
                    ...prev.auditLog.nodes,
                    ...fetchMoreResult.auditLog.nodes,
                  ],
                },
              }),
            })
          }
        >
          Carregar mais
        </Button>
      ) : null}
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{open?.summary}</DialogTitle>
            <DialogDescription>
              {open
                ? `${formatDateTime(open.createdAt)} · ${open.actorName} · ${open.action}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['before', 'after'] as const).map((k) => (
              <div key={k} className="min-w-0">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {k === 'before' ? 'Antes' : 'Depois'}
                </p>
                <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs">
                  {open?.[k] ?? '—'}
                </pre>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
