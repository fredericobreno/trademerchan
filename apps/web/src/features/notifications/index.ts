import { shellSlots } from '@/app/layout/shell-slots';
import { logoutHooks } from '@/features/auth';
import { BranchFromUrl } from './components/branch-from-url';
import { disablePushOnLogout } from './push';

shellSlots.banner.push(BranchFromUrl);
logoutHooks.push(disablePushOnLogout);

export { NotificationBell } from './components/notification-bell';
export { notificationsShellRoutes } from './routes';
