import { useMutation, useQuery } from '@apollo/client/react';
import { useState } from 'react';
import {
  ExitReasonsDocument,
  SetStockLocationDocument,
  SetStockMinimumDocument,
  StockEntryDocument,
  StockExitDocument,
  type StockItemFieldsFragment,
} from 'shared/web';
import { toast } from 'sonner';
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
  FieldDescription,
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
import { Textarea } from '@/components/ui/textarea';
import {
  errorMessage,
  type FieldErrors,
  fieldErrors,
} from '@/lib/graphql-errors';

export type StockDialogKind = 'entry' | 'exit' | 'location' | 'min';

const TITLES: Record<StockDialogKind, string> = {
  entry: 'Entrada de estoque',
  exit: 'Saída manual',
  location: 'Endereço no estoque',
  min: 'Estoque mínimo',
};

export const StockDialog = ({
  kind,
  item,
  onClose,
}: {
  kind: StockDialogKind;
  item: StockItemFieldsFragment;
  onClose: () => void;
}) => {
  const [qty, setQty] = useState(kind === 'min' ? item.minimum : 1);
  const [text, setText] = useState(
    kind === 'location' ? (item.location ?? '') : '',
  );
  const [reasonId, setReasonId] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const { data: reasons } = useQuery(ExitReasonsDocument, {
    variables: { status: 'ACTIVE' },
    skip: kind !== 'exit',
  });
  const [entry, e1] = useMutation(StockEntryDocument);
  const [exit, e2] = useMutation(StockExitDocument);
  const [location, e3] = useMutation(SetStockLocationDocument);
  const [minimum, e4] = useMutation(SetStockMinimumDocument);
  const busy = e1.loading || e2.loading || e3.loading || e4.loading;
  const productId = item.product.id;

  const confirm = async () => {
    setErrors({});
    try {
      if (kind === 'entry')
        await entry({
          variables: {
            input: { productId, quantity: qty, note: text || null },
          },
        });
      if (kind === 'exit')
        await exit({
          variables: {
            input: { productId, quantity: qty, reasonId, justification: text },
          },
        });
      if (kind === 'location')
        await location({ variables: { productId, location: text || null } });
      if (kind === 'min')
        await minimum({ variables: { productId, minimum: qty } });
      toast.success('Salvo.');
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      if (Object.keys(fields).length === 0) toast.error(errorMessage(err));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TITLES[kind]}</DialogTitle>
          <DialogDescription>
            {item.product.code} — {item.product.name} · disponível{' '}
            {item.available} (saldo {item.onHand ?? 0}, reservado{' '}
            {item.reserved ?? 0})
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          {kind !== 'location' ? (
            <Field
              data-invalid={
                errors.quantity || errors.minimum ? true : undefined
              }
            >
              <FieldLabel htmlFor="qty">
                {kind === 'min'
                  ? 'Mínimo (unidades)'
                  : 'Quantidade (unidades) *'}
              </FieldLabel>
              <Input
                id="qty"
                type="number"
                min={0}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
              />
              {errors.quantity || errors.minimum ? (
                <FieldError>{errors.quantity ?? errors.minimum}</FieldError>
              ) : null}
              {kind === 'min' ? (
                <FieldDescription>
                  O alerta vai para admin da filial e back office quando o
                  disponível cruza o mínimo para baixo.
                </FieldDescription>
              ) : null}
            </Field>
          ) : null}
          {kind === 'exit' ? (
            <Field data-invalid={errors.reasonId ? true : undefined}>
              <FieldLabel htmlFor="reason">Motivo *</FieldLabel>
              <Select value={reasonId} onValueChange={setReasonId}>
                <SelectTrigger id="reason" className="w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {reasons?.exitReasons.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.reasonId ? (
                <FieldError>{errors.reasonId}</FieldError>
              ) : null}
              <FieldDescription>
                Entrada lançada errada? Corrija com saída "Ajuste de
                inventário".
              </FieldDescription>
            </Field>
          ) : null}
          {kind === 'entry' || kind === 'exit' ? (
            <Field data-invalid={errors.justification ? true : undefined}>
              <FieldLabel htmlFor="text">
                {kind === 'entry' ? 'Observação' : 'Justificativa *'}
              </FieldLabel>
              <Textarea
                id="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {errors.justification ? (
                <FieldError>{errors.justification}</FieldError>
              ) : null}
              {kind === 'entry' ? (
                <FieldDescription>
                  Sem nota fiscal, lote, validade ou custo.
                </FieldDescription>
              ) : null}
            </Field>
          ) : null}
          {kind === 'location' ? (
            <Field>
              <FieldLabel htmlFor="loc">Endereço</FieldLabel>
              <Input
                id="loc"
                value={text}
                placeholder="Ex.: Rua A, prateleira 3, nível 2"
                onChange={(e) => setText(e.target.value)}
              />
              <FieldDescription>
                Texto livre. Um endereço por produto na filial.
              </FieldDescription>
            </Field>
          ) : null}
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={busy || (kind === 'exit' && (!reasonId || !text.trim()))}
            onClick={() => void confirm()}
          >
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
