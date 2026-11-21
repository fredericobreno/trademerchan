import { useMutation, useQuery } from '@apollo/client/react';
import { BellIcon } from 'lucide-react';
import {
  MarkAllNotificationsReadDocument,
  NotificationsDocument,
} from 'shared/web';
import { PageHeader, RuleNote } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { useSession } from '@/features/auth';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PushCard } from '../components/push-card';
import { useOpenNotification } from '../use-open-notification';

export const NotificationsPage = () => {
  const session = useSession();
  const { data, fetchMore } = useQuery(NotificationsDocument, {
    variables: { first: 30 },
  });
  const [markAll] = useMutation(MarkAllNotificationsReadDocument, {
    refetchQueries: [NotificationsDocument],
  });
  const open = useOpenNotification();
  const items = data?.notifications.nodes ?? [];
  const pageInfo = data?.notifications.pageInfo;

  return (
    <>
      <PageHeader
        title="Notificações"
        description="As mesmas notificações enviadas por push, de todas as suas filiais."
        actions={
          <Button variant="outline" onClick={() => void markAll()}>
            Marcar todas como lidas
          </Button>
        }
      />
      <PushCard />
      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BellIcon />
            </EmptyMedia>
            <EmptyTitle>Sem notificações</EmptyTitle>
            <EmptyDescription>
              Avisos de pedidos e de estoque aparecem aqui.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col divide-y rounded-xl border">
          {items.map((n) => (
            <button
              type="button"
              key={n.id}
              onClick={() => void open(n)}
              className={cn(
                'flex items-start gap-3 p-4 text-left hover:bg-muted',
                !n.read && 'bg-primary/5',
              )}
            >
              <span
                className={cn(
                  'mt-1.5 size-2 shrink-0 rounded-full',
                  n.read ? 'bg-transparent' : 'bg-primary',
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{n.title}</p>
                <p className="text-sm text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDateTime(n.createdAt)}
                </p>
              </div>
              {n.branchName ? (
                <Badge
                  variant={
                    n.branchId === session.branchId ? 'secondary' : 'outline'
                  }
                >
                  {n.branchName}
                </Badge>
              ) : null}
            </button>
          ))}
        </div>
      )}
      {pageInfo?.hasNextPage ? (
        <Button
          variant="outline"
          className="mt-4"
          onClick={() =>
            void fetchMore({
              variables: { after: pageInfo.endCursor },
              updateQuery: (prev, { fetchMoreResult }) => ({
                ...fetchMoreResult,
                notifications: {
                  ...fetchMoreResult.notifications,
                  nodes: [
                    ...prev.notifications.nodes,
                    ...fetchMoreResult.notifications.nodes,
                  ],
                },
              }),
            })
          }
        >
          Carregar mais
        </Button>
      ) : null}
      <div className="mt-4">
        <RuleNote>
          Abrir uma notificação de outra filial troca para ela. Não dá para
          desligar tipos de notificação, e nada vai por e-mail.
        </RuleNote>
      </div>
    </>
  );
};
