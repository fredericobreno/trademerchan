import { useQuery, useSubscription } from '@apollo/client/react';
import { BellIcon } from 'lucide-react';
import { Link } from 'react-router';
import { NotificationAddedDocument, NotificationsDocument } from 'shared/web';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useSession } from '@/features/auth';
import { formatDateTime } from '@/lib/format';
import { useOpenNotification } from '../use-open-notification';

export const NotificationBell = () => {
  const session = useSession();
  const skip = session.platform || session.status !== 'authenticated';
  const { data, refetch } = useQuery(NotificationsDocument, {
    variables: { first: 6 },
    skip,
    // Fallback when the socket is down; real time does the rest.
    pollInterval: 5 * 60_000,
  });
  useSubscription(NotificationAddedDocument, {
    skip,
    onData: () => void refetch(),
  });
  const open = useOpenNotification();
  if (session.platform) return null;
  const unread = data?.unreadNotificationsCount ?? 0;
  const items = data?.notifications.nodes ?? [];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Notificações"
        >
          <BellIcon />
          {unread > 0 ? (
            <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-medium">Notificações</p>
          <Link
            to="/notificacoes"
            className="text-xs text-primary hover:underline"
          >
            Ver todas
          </Link>
        </div>
        <div className="max-h-96 overflow-auto">
          {items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              Nenhuma notificação.
            </p>
          ) : (
            items.map((n) => (
              <button
                type="button"
                key={n.id}
                onClick={() => void open(n)}
                className="flex w-full flex-col items-start gap-0.5 border-b px-3 py-2 text-left last:border-0 hover:bg-muted"
              >
                <span className="flex w-full items-center gap-2 text-sm font-medium">
                  {!n.read ? (
                    <span className="size-2 shrink-0 rounded-full bg-primary" />
                  ) : null}
                  {n.title}
                </span>
                <span className="text-xs text-muted-foreground">{n.body}</span>
                <span className="text-[11px] text-muted-foreground">
                  {formatDateTime(n.createdAt)}
                  {n.branchName ? ` · ${n.branchName}` : ''}
                </span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
