import { useMutation, useQuery } from '@apollo/client/react';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import {
  TransferOptionsDocument,
  TransferStockDocument,
  TransfersDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { PageHeader, RuleNote } from '@/components/common';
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
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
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
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/format';
import {
  errorMessage,
  type FieldErrors,
  fieldErrors,
} from '@/lib/graphql-errors';

const EMPTY = {
  productId: '',
  fromBranchId: '',
  toBranchId: '',
  quantity: 1,
  justification: '',
};

export const TransfersPage = () => {
  const { data } = useQuery(TransfersDocument, { variables: { first: 50 } });
  const { data: options } = useQuery(TransferOptionsDocument);
  const [transfer, { loading }] = useMutation(TransferStockDocument, {
    refetchQueries: [TransfersDocument],
  });
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const products = (options?.products ?? []).filter(Boolean);
  const branches = options?.branches ?? [];

  return (
    <>
      <PageHeader
        title="Transferências"
        description="Movem produtos da empresa entre filiais, na hora. A filial de destino não confirma."
        actions={
          <Button
            onClick={() => {
              setErrors({});
              setForm(EMPTY);
            }}
          >
            <PlusIcon data-icon="inline-start" />
            Nova transferência
          </Button>
        }
      />
      <div className="mb-4">
        <RuleNote>
          Só produtos da empresa e só a quantidade disponível na origem.
        </RuleNote>
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Produto</TableHead>
              <TableHead>De → Para</TableHead>
              <TableHead className="text-right">Qtd.</TableHead>
              <TableHead className="hidden md:table-cell">
                Justificativa
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.transfers.nodes.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="whitespace-nowrap text-xs">
                  {formatDateTime(t.createdAt)}
                </TableCell>
                <TableCell>
                  {t.productCode} — {t.productName}
                </TableCell>
                <TableCell>
                  {t.fromBranchName} → {t.toBranchName}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {t.quantity}
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">
                  {t.justification}
                  <p className="text-xs text-muted-foreground">{t.actorName}</p>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova transferência</DialogTitle>
            <DialogDescription>
              Sai da origem e entra no destino na hora.
            </DialogDescription>
          </DialogHeader>
          {form ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="t-product">
                  Produto da empresa *
                </FieldLabel>
                <Select
                  value={form.productId}
                  onValueChange={(v) => setForm({ ...form, productId: v })}
                >
                  <SelectTrigger id="t-product" className="w-full">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                {(['fromBranchId', 'toBranchId'] as const).map((key) => (
                  <Field
                    key={key}
                    data-invalid={errors[key] ? true : undefined}
                  >
                    <FieldLabel htmlFor={`t-${key}`}>
                      {key === 'fromBranchId' ? 'Origem *' : 'Destino *'}
                    </FieldLabel>
                    <Select
                      value={form[key]}
                      onValueChange={(v) => setForm({ ...form, [key]: v })}
                    >
                      <SelectTrigger id={`t-${key}`} className="w-full">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors[key] ? (
                      <FieldError>{errors[key]}</FieldError>
                    ) : null}
                  </Field>
                ))}
              </div>
              <Field>
                <FieldLabel htmlFor="t-qty">Quantidade *</FieldLabel>
                <Input
                  id="t-qty"
                  type="number"
                  min={1}
                  value={form.quantity}
                  onChange={(e) =>
                    setForm({ ...form, quantity: Number(e.target.value) })
                  }
                />
              </Field>
              <Field data-invalid={errors.justification ? true : undefined}>
                <FieldLabel htmlFor="t-just">Justificativa *</FieldLabel>
                <Textarea
                  id="t-just"
                  value={form.justification}
                  onChange={(e) =>
                    setForm({ ...form, justification: e.target.value })
                  }
                />
                {errors.justification ? (
                  <FieldError>{errors.justification}</FieldError>
                ) : null}
              </Field>
            </FieldGroup>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button
              disabled={
                loading ||
                !form?.productId ||
                !form.fromBranchId ||
                !form.toBranchId
              }
              onClick={async () => {
                if (!form) return;
                setErrors({});
                try {
                  await transfer({ variables: { input: form } });
                  toast.success('Transferência feita.');
                  setForm(null);
                } catch (err) {
                  const fields = fieldErrors(err);
                  setErrors(fields);
                  if (Object.keys(fields).length === 0)
                    toast.error(errorMessage(err));
                }
              }}
            >
              Transferir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
