import { useMutation, useQuery } from '@apollo/client/react';
import {
  BrandsDocument,
  CreateProductDocument,
  ProductsDocument,
  SetProductActiveDocument,
  UpdateProductDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { RuleNote, ScopeBadge } from '@/components/common';
import { CrudPage } from '@/components/crud-page';
import { useSession } from '@/features/auth';
import { errorMessage, fieldErrors } from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';

type Row = {
  id: string;
  code: number;
  name: string;
  description: string | null;
  dimensions: string | null;
  imageKey: string | null;
  imageUrl: string | null;
  brandId: string;
  branchName: string | null;
  active: boolean;
  editable: boolean;
  brand: { name: string; active: boolean };
};

export const ProductsPage = () => {
  const session = useSession();
  const company = session.branchId === null;
  const { data, loading } = useQuery(ProductsDocument, {
    variables: { status: 'ALL' },
  });
  const { data: brands } = useQuery(BrandsDocument, {
    variables: { status: 'ACTIVE' },
  });
  const [create] = useMutation(CreateProductDocument, {
    refetchQueries: [ProductsDocument],
  });
  const [update] = useMutation(UpdateProductDocument);
  const [setActive] = useMutation(SetProductActiveDocument);
  const nextCode = useNextCode('PRODUCT');
  const brandOptions = (brands?.brands ?? []).map((b) => ({
    value: b.id,
    label: `${b.name}${b.branchId ? ' (filial)' : ''}`,
  }));

  return (
    <CrudPage<Row & Record<string, unknown>>
      title={company ? 'Produtos da empresa' : 'Produtos da filial'}
      entityLabel="produto"
      description={
        company
          ? 'Aparecem automaticamente em todas as filiais. Só usam marcas da empresa.'
          : 'Produtos da empresa aparecem aqui, mas só o ADMIN os altera. Produtos da filial usam marca da empresa ou da própria filial.'
      }
      note={
        company ? (
          <RuleNote>
            Desativar não apaga o saldo: o produto só deixa de aparecer para
            criar pedidos. O código continua ocupado.
          </RuleNote>
        ) : (
          <RuleNote>
            Outra filial precisa deste produto? Ele não é transferido: o ADMIN
            cria o produto na empresa, o back office passa o saldo (saída
            "ajuste de inventário" + entrada), os pedidos abertos são
            finalizados e o produto da filial é desativado.
          </RuleNote>
        )
      }
      loading={loading}
      rows={(data?.products ?? []) as (Row & Record<string, unknown>)[]}
      searchText={(r) => `${r.code} ${r.name} ${r.brand.name}`}
      canEdit={(r) => r.editable}
      columns={[
        {
          header: 'Código',
          cell: (r) => r.code,
          className: 'w-20 tabular-nums',
        },
        {
          header: 'Produto',
          cell: (r) => (
            <div className="flex items-center gap-2">
              {r.imageUrl ? (
                <img
                  src={r.imageUrl}
                  alt=""
                  className="size-8 rounded object-cover"
                />
              ) : null}
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[r.description, r.dimensions].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          ),
        },
        {
          header: 'Marca',
          cell: (r) => `${r.brand.name}${r.brand.active ? '' : ' (inativa)'}`,
        },
        ...(company
          ? []
          : [
              {
                header: 'Nível',
                cell: (r: Row) => <ScopeBadge branchName={r.branchName} />,
              },
            ]),
      ]}
      fields={[
        {
          key: 'code',
          label: 'Código',
          type: 'number',
          required: true,
          readOnly: (isNew) => !isNew,
        },
        { key: 'name', label: 'Nome', required: true },
        {
          key: 'brandId',
          label: 'Marca',
          type: 'select',
          required: true,
          options: brandOptions,
        },
        { key: 'dimensions', label: 'Dimensões', placeholder: 'Texto livre' },
        { key: 'description', label: 'Descrição', type: 'textarea' },
        {
          key: 'imageKey',
          label: 'Imagem',
          type: 'image',
          uploadKind: 'PRODUCT_IMAGE',
        },
      ]}
      newItem={async () => ({
        id: '',
        code: await nextCode(),
        name: '',
        description: '',
        dimensions: '',
        imageKey: null,
        imageUrl: null,
        brandId: '',
        branchName: null,
        active: true,
        editable: true,
        brand: { name: '', active: true },
      })}
      onSave={async (item, isNew) => {
        const input = {
          code: Number(item.code),
          name: item.name,
          brandId: item.brandId,
          description: item.description || null,
          dimensions: item.dimensions || null,
          imageKey: item.imageKey,
        };
        try {
          if (isNew) await create({ variables: { input } });
          else await update({ variables: { id: item.id, input } });
          toast.success('Produto salvo.');
          return true;
        } catch (err) {
          return fieldErrors(err);
        }
      }}
      onToggleActive={async (row) => {
        try {
          await setActive({ variables: { id: row.id, active: !row.active } });
          toast.success(
            row.active
              ? 'Produto desativado. O saldo continua; ele some da criação de pedidos.'
              : 'Produto reativado.',
          );
        } catch (err) {
          toast.error(errorMessage(err));
        }
      }}
    />
  );
};
