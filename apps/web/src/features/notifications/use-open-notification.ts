import { useMutation } from '@apollo/client/react';
import { useNavigate } from 'react-router';
import {
  MarkNotificationReadDocument,
  type NotificationFieldsFragment,
  UnreadNotificationsCountDocument,
} from 'shared/web';
import { useSession } from '@/features/auth';

/** Marks as read, switches to the notification's branch when needed and opens it. */
export const useOpenNotification = () => {
  const session = useSession();
  const navigate = useNavigate();
  const [markRead] = useMutation(MarkNotificationReadDocument, {
    refetchQueries: [UnreadNotificationsCountDocument],
  });
  return async (n: NotificationFieldsFragment) => {
    if (!n.read) await markRead({ variables: { id: n.id } });
    if (n.branchId && n.branchId !== session.branchId) {
      await session.selectBranch(n.branchId);
    }
    navigate(n.link);
  };
};
