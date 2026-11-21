import { useMutation, useQuery } from '@apollo/client/react';
import {
  BranchGroupsDocument,
  CreateBranchGroupDocument,
  DeleteBranchGroupDocument,
  UpdateBranchGroupDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { CrudPage } from '@/components/crud-page';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { fieldErrors } from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';

type Row = {
  id: string;
  code: number;
  name: string;
  branches: { id: string; name: string }[];
};

export const GroupsPage = () => {
  const { data, loading } = useQuery(BranchGroupsDocument);
  const refetchQueries = [BranchGroupsDocument];
  const [create] = useMutation(CreateBranchGroupDocument, { refetchQueries });
  const [update] = useMutation(UpdateBranchGroupDocument, { refetchQueries });
  const [remove] = useMutation(DeleteBranchGroupDocument, { refetchQueries });
  const nextCode = useNextCode('BRANCH_GROUP');

  return (
    <CrudPage<Row & Record<string, unknown>>
      title="Grupos de filiais"
      entityLabel="grupo"
      description="Agrupam filiais para métricas (ex.: regional). Uma filial fica em no máximo um grupo."
      loading={loading}
      rows={(data?.branchGroups ?? []) as (Row & Record<string, unknown>)[]}
      searchText={(r) => `${r.code} ${r.name}`}
      columns={[
        {
          header: 'Código',
          cell: (r) => r.code,
          className: 'w-20 tabular-nums',
        },
        { header: 'Nome', cell: (r) => r.name },
        {
          header: 'Filiais',
          cell: (r) => r.branches.map((b) => b.name).join(', ') || '—',
        },
      ]}
      fields={[
        {
          key: 'code',
          label: 'Código',
          type: 'number',
          required: true,
          readOnly: (isNew) => !isNew,
          hint: 'Não muda depois de criado.',
        },
        { key: 'name', label: 'Nome', required: true },
      ]}
      newItem={async () => ({
        id: '',
        code: await nextCode(),
        name: '',
        branches: [],
      })}
      onSave={async (item, isNew) => {
        const input = { code: Number(item.code), name: item.name };
        try {
          if (isNew) await create({ variables: { input } });
          else await update({ variables: { id: item.id, input } });
          toast.success('Grupo salvo.');
          return true;
        } catch (err) {
          return fieldErrors(err);
        }
      }}
      rowActions={(row) => (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm" variant="ghost" className="text-destructive">
              Excluir
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir o grupo {row.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                As filiais dele ficam sem grupo. O código {row.code} continua
                ocupado.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={async () => {
                  await remove({ variables: { id: row.id } });
                  toast.success('Grupo excluído.');
                }}
              >
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    />
  );
};
