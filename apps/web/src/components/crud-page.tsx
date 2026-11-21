import { PencilIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import type { UploadKind } from 'shared/web';
import { toast } from 'sonner';
import { ActiveBadge, PageHeader } from '@/components/common';
import { ImageUpload } from '@/components/image-upload';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { lookupCep } from '@/lib/cep';
import type { FieldErrors } from '@/lib/graphql-errors';
import { cn } from '@/lib/utils';

export type FieldDef = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'select' | 'email' | 'cep' | 'image';
  /** For `image`: where the upload goes. The form keeps `imageKey` and `imageUrl`. */
  uploadKind?: UploadKind;
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
  readOnly?: (isNew: boolean) => boolean;
  full?: boolean;
};

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
};

type Row = { id: string; active?: boolean } & Record<string, unknown>;

const NONE = '__none__';

/** A `cep` field fills these keys of the same form. */
const CEP_TARGETS = ['street', 'district', 'city', 'state'] as const;

export const CrudPage = <T extends Row>({
  title,
  description,
  rows,
  columns,
  fields,
  newItem,
  onSave,
  onToggleActive,
  canCreate = true,
  canEdit = () => true,
  rowActions,
  searchText,
  note,
  headerExtra,
  entityLabel,
  loading = false,
}: {
  title: string;
  description?: ReactNode;
  rows: T[];
  columns: Column<T>[];
  fields: FieldDef[];
  newItem: () => T | Promise<T>;
  /** Resolves true on success, or the field errors to show. */
  onSave: (item: T, isNew: boolean) => Promise<true | FieldErrors>;
  onToggleActive?: (row: T) => void;
  canCreate?: boolean;
  canEdit?: (row: T) => boolean;
  rowActions?: (row: T) => ReactNode;
  searchText: (row: T) => string;
  note?: ReactNode;
  headerExtra?: ReactNode;
  entityLabel: string;
  loading?: boolean;
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'active' | 'inactive' | 'all'>('active');
  const [editing, setEditing] = useState<{ item: T; isNew: boolean } | null>(
    null,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const open = (item: T, isNew: boolean) => {
    setErrors({});
    setEditing({ item, isNew });
  };
  const hasActive = rows.some((r) => typeof r.active === 'boolean');

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (hasActive && filter !== 'all') {
          if (filter === 'active' && !r.active) return false;
          if (filter === 'inactive' && r.active) return false;
        }
        return searchText(r).toLowerCase().includes(query.toLowerCase());
      }),
    [rows, filter, query, searchText, hasActive],
  );

  const set = (key: string, value: unknown) =>
    setEditing((e) => (e ? { ...e, item: { ...e.item, [key]: value } } : e));

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {headerExtra}
            {canCreate ? (
              <Button onClick={async () => open(await newItem(), true)}>
                <PlusIcon data-icon="inline-start" />
                Novo {entityLabel}
              </Button>
            ) : null}
          </>
        }
      />
      {note ? <div className="mb-4">{note}</div> : null}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <InputGroup className="sm:max-w-xs">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Buscar por código ou nome"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </InputGroup>
        {hasActive ? (
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as typeof filter)}
          >
            <TabsList>
              <TabsTrigger value="active">Ativos</TabsTrigger>
              <TabsTrigger value="inactive">Inativos</TabsTrigger>
              <TabsTrigger value="all">Todos</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
      </div>

      {loading && rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Carregando…
        </p>
      ) : visible.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Nada por aqui</EmptyTitle>
            <EmptyDescription>
              Nenhum registro encontrado com esses filtros.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((c) => (
                  <TableHead key={c.header} className={c.className}>
                    {c.header}
                  </TableHead>
                ))}
                {hasActive ? <TableHead>Status</TableHead> : null}
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(!row.active && hasActive && 'opacity-60')}
                >
                  {columns.map((c) => (
                    <TableCell key={c.header} className={c.className}>
                      {c.cell(row)}
                    </TableCell>
                  ))}
                  {hasActive ? (
                    <TableCell>
                      <ActiveBadge active={Boolean(row.active)} />
                    </TableCell>
                  ) : null}
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {rowActions?.(row)}
                      {canEdit(row) ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Editar"
                            onClick={() => open(row, false)}
                          >
                            <PencilIcon />
                          </Button>
                          {onToggleActive ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onToggleActive(row)}
                            >
                              {row.active ? 'Desativar' : 'Reativar'}
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing?.isNew ? `Novo ${entityLabel}` : `Editar ${entityLabel}`}
            </DialogTitle>
            <DialogDescription>
              Campos com * são obrigatórios.
            </DialogDescription>
          </DialogHeader>
          {editing ? (
            <form
              id="crud-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const missing = fields.find(
                  (f) =>
                    f.required &&
                    (editing.item[f.key] === '' ||
                      editing.item[f.key] === null ||
                      editing.item[f.key] === undefined),
                );
                if (missing) {
                  toast.error(`Preencha: ${missing.label}`);
                  return;
                }
                setSaving(true);
                try {
                  const result = await onSave(editing.item, editing.isNew);
                  if (result === true) setEditing(null);
                  else setErrors(result);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                {fields.map((f) => (
                  <FormField
                    key={f.key}
                    def={f}
                    value={editing.item[f.key]}
                    isNew={editing.isNew}
                    error={errors[f.key]}
                    imageUrl={
                      editing.item.imageUrl as string | null | undefined
                    }
                    onImage={(img) => {
                      set('imageKey', img?.key ?? null);
                      set('imageUrl', img?.url ?? null);
                    }}
                    onChange={(v) => set(f.key, v)}
                    onCep={async (cep) => {
                      try {
                        const address = await lookupCep(cep);
                        if (!address) {
                          toast.error('CEP não encontrado.');
                          return;
                        }
                        const values = [
                          address.street,
                          address.district,
                          address.city,
                          address.state,
                        ];
                        CEP_TARGETS.forEach((key, i) => {
                          set(key, values[i]);
                        });
                      } catch {
                        toast.error('Não foi possível consultar o CEP.');
                      }
                    }}
                  />
                ))}
              </FieldGroup>
            </form>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="crud-form" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const FormField = ({
  def,
  value,
  isNew,
  error,
  imageUrl,
  onImage,
  onChange,
  onCep,
}: {
  def: FieldDef;
  value: unknown;
  isNew: boolean;
  error?: string;
  imageUrl?: string | null;
  onImage: (img: { key: string; url: string } | null) => void;
  onChange: (v: unknown) => void;
  onCep: (cep: string) => void;
}) => {
  const id = `f-${def.key}`;
  const readOnly = def.readOnly?.(isNew) ?? false;
  const label = `${def.label}${def.required ? ' *' : ''}`;
  const full = def.full || def.type === 'textarea' || def.type === 'image';

  return (
    <Field
      className={cn(full && 'sm:col-span-2')}
      data-invalid={error ? true : undefined}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {def.type === 'image' && def.uploadKind ? (
        <ImageUpload
          kind={def.uploadKind}
          label={def.label}
          value={imageUrl ?? null}
          onChange={onImage}
        />
      ) : def.type === 'select' ? (
        <Select
          value={(value as string | null) ?? NONE}
          onValueChange={(v) => onChange(v === NONE ? null : v)}
          disabled={readOnly}
        >
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {def.options?.map((o) => (
              <SelectItem key={o.value} value={o.value || NONE}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : def.type === 'textarea' ? (
        <Textarea
          id={id}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          placeholder={def.placeholder}
        />
      ) : def.type === 'cep' ? (
        <div className="flex gap-2">
          <Input
            id={id}
            value={(value as string) ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="00000-000"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => onCep(String(value ?? ''))}
          >
            Buscar
          </Button>
        </div>
      ) : (
        <Input
          id={id}
          type={
            def.type === 'number'
              ? 'number'
              : def.type === 'email'
                ? 'email'
                : 'text'
          }
          value={(value as string | number) ?? ''}
          onChange={(e) =>
            onChange(
              def.type === 'number' ? Number(e.target.value) : e.target.value,
            )
          }
          readOnly={readOnly}
          placeholder={def.placeholder}
          className={cn(readOnly && 'bg-muted')}
        />
      )}
      {def.hint ? <FieldDescription>{def.hint}</FieldDescription> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
};
