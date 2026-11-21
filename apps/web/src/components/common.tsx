import type { ReactNode } from 'react';
import { ORDER_STATUS_LABEL, type OrderStatus } from 'shared';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export const PageHeader = ({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
    </div>
    {actions ? (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    ) : null}
  </div>
);

const STATUS_STYLE: Record<OrderStatus, string> = {
  AWAITING_APPROVAL:
    'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300',
  PICKING: 'bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-300',
  IN_TRANSIT:
    'bg-violet-100 text-violet-900 dark:bg-violet-500/15 dark:text-violet-300',
  DELIVERED:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300',
  RETURNED:
    'bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-300',
  REJECTED: 'bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-300',
  CANCELLED: 'bg-muted text-muted-foreground',
};

export const StatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge className={cn('border-transparent', STATUS_STYLE[status])}>
    {ORDER_STATUS_LABEL[status]}
  </Badge>
);

export const ActiveBadge = ({ active }: { active: boolean }) =>
  active ? (
    <Badge variant="outline">Ativo</Badge>
  ) : (
    <Badge variant="secondary" className="text-muted-foreground">
      Inativo
    </Badge>
  );

export const ScopeBadge = ({ branchName }: { branchName: string | null }) =>
  branchName ? (
    <Badge variant="outline">Filial {branchName}</Badge>
  ) : (
    <Badge variant="secondary">Empresa</Badge>
  );

export const Stat = ({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'warning' | 'danger';
}) => (
  <div className="rounded-xl border bg-card p-4">
    <p className="text-xs font-medium text-muted-foreground">{label}</p>
    <p
      className={cn(
        'mt-1 text-2xl font-semibold tabular-nums',
        tone === 'warning' && 'text-amber-600 dark:text-amber-400',
        tone === 'danger' && 'text-destructive',
      )}
    >
      {value}
    </p>
    {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
  </div>
);

export const RuleNote = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
    {children}
  </p>
);
