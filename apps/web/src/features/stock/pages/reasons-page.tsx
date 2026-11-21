import { useMutation, useQuery } from '@apollo/client/react';
import {
  CreateExitReasonDocument,
  ExitReasonsDocument,
  RenameExitReasonDocument,
  SetExitReasonActiveDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { RuleNote } from '@/components/common';
import { CrudPage } from '@/components/crud-page';
import { errorMessage, fieldErrors } from '@/lib/graphql-errors';

type Row = { id: string; name: string; active: boolean };

export const ReasonsPage = () => {
  const { data, loading } = useQuery(ExitReasonsDocument, {
    variables: { status: 'ALL' },
  });
  const [create] = useMutation(CreateExitReasonDocument, {
    refetchQueries: [ExitReasonsDocument],
  });
  const [rename] = useMutation(RenameExitReasonDocument);
  const [setActive] = useMutation(SetExitReasonActiveDocument);
  return (
    <CrudPage<Row & Record<string, unknown>>
      title="Motivos de saída"
      entityLabel="motivo"
      description="Lista única da empresa, usada pelo back office nas saídas manuais."
      note={
        <RuleNote>
          Motivo desativado some das novas saídas, mas continua no histórico.
        </RuleNote>
      }
      loading={loading}
      rows={(data?.exitReasons ?? []) as (Row & Record<string, unknown>)[]}
      searchText={(r) => r.name}
      columns={[{ header: 'Motivo', cell: (r) => r.name }]}
      fields={[{ key: 'name', label: 'Nome', required: true }]}
      newItem={() => ({ id: '', name: '', active: true })}
      onSave={async (item, isNew) => {
        try {
          if (isNew) await create({ variables: { name: item.name } });
          else await rename({ variables: { id: item.id, name: item.name } });
          toast.success('Motivo salvo.');
          return true;
        } catch (err) {
          return fieldErrors(err);
        }
      }}
      onToggleActive={async (row) => {
        try {
          await setActive({ variables: { id: row.id, active: !row.active } });
        } catch (err) {
          toast.error(errorMessage(err));
        }
      }}
    />
  );
};
