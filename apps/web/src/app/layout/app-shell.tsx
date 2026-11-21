import {
  BellIcon,
  BoxesIcon,
  Building2Icon,
  CheckIcon,
  ChevronsUpDownIcon,
  ClipboardListIcon,
  KeyRoundIcon,
  LogOutIcon,
  PlusCircleIcon,
  StoreIcon,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ROLE_LABEL } from 'shared';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { useSession } from '@/features/auth';
import { useBranding } from '@/features/branding';
import { NotificationBell } from '@/features/notifications';
import { initials } from '@/lib/format';
import { errorMessage } from '@/lib/graphql-errors';
import { cn } from '@/lib/utils';
import { InstallBanner } from '../pwa/install-banner';
import { homeFor, navFor } from './nav';
import { shellSlots } from './shell-slots';
import { TenantLogo } from './tenant-logo';

const isActivePath = (pathname: string, to: string) => {
  if (to === '/pedidos')
    return (
      pathname === '/pedidos' ||
      (pathname.startsWith('/pedidos/') &&
        !pathname.startsWith('/pedidos/novo'))
    );
  if (to === '/estoque')
    return (
      pathname === '/estoque' ||
      (pathname.startsWith('/estoque/') &&
        !pathname.startsWith('/estoque/abaixo'))
    );
  return pathname.startsWith(to);
};

export const AppShell = () => {
  const session = useSession();
  const location = useLocation();
  const branding = useBranding();
  const groups = navFor(session.role, session);
  const appName = session.platform
    ? 'Plataforma'
    : (branding?.appName ?? session.tenant?.appName ?? '');

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1.5">
            <TenantLogo name={appName || 'P'} logoUrl={branding?.logoUrl} />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-semibold">{appName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {window.location.host}
              </p>
            </div>
          </div>
          {session.platform ? null : <BranchSwitcher />}
        </SidebarHeader>
        <SidebarContent>
          {groups.map((g) => (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActivePath(location.pathname, item.to)}
                      >
                        <NavLink to={item.to}>
                          <item.icon />
                          <span>{item.label}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <UserMenu />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-4" />
          <ContextLabel />
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            {shellSlots.headerEnd.map((Slot, i) => (
              // Slots are registered once at startup, so the index is stable.
              // biome-ignore lint/suspicious/noArrayIndexKey: static list
              <Slot key={i} />
            ))}
          </div>
        </header>
        <InstallBanner />
        {shellSlots.banner.map((Slot, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static list
          <Slot key={i} />
        ))}
        <main
          className={cn(
            'mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6',
            session.role === 'OPERATOR' && 'pb-24 md:pb-6',
          )}
        >
          <Outlet />
        </main>
        {session.role === 'OPERATOR' ? <BottomNav /> : null}
      </SidebarInset>
    </SidebarProvider>
  );
};

const ContextLabel = () => {
  const session = useSession();
  if (session.platform)
    return <span className="text-sm font-medium">Portal da plataforma</span>;
  const branch = session.branches.find((b) => b.id === session.branchId);
  return (
    <span className="truncate text-sm font-medium">
      {branch ? `Filial ${branch.name}` : 'Empresa'}
      <span className="ml-2 font-normal text-muted-foreground">
        {session.role ? ROLE_LABEL[session.role] : ''}
      </span>
    </span>
  );
};

/** The ADMIN sees every branch plus the company context; others see their branches. */
const BranchSwitcher = () => {
  const session = useSession();
  const navigate = useNavigate();
  const current = session.branches.find((b) => b.id === session.branchId);

  if (!session.isAdmin && session.branches.length <= 1) return null;

  const choose = async (branchId: string | null) => {
    try {
      await session.selectBranch(branchId);
      navigate(homeFor(null, { platform: false, branchId }));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full justify-between">
          <span className="flex items-center gap-2 truncate">
            {current ? <StoreIcon /> : <Building2Icon />}
            {current ? current.name : 'Empresa'}
          </span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60" align="start">
        <DropdownMenuLabel>Trocar de contexto</DropdownMenuLabel>
        {session.isAdmin ? (
          <DropdownMenuItem onClick={() => choose(null)}>
            <Building2Icon />
            Empresa
            {session.branchId === null ? (
              <CheckIcon className="ml-auto" />
            ) : null}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {session.branches.map((b) => (
            <DropdownMenuItem key={b.id} onClick={() => choose(b.id)}>
              <StoreIcon />
              <span className={cn(!b.active && 'text-muted-foreground')}>
                {b.name}
                {!b.active ? ' (inativa)' : ''}
              </span>
              {session.branchId === b.id ? (
                <CheckIcon className="ml-auto" />
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const UserMenu = () => {
  const session = useSession();
  const navigate = useNavigate();
  if (!session.me) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg">
          <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold">
            {initials(session.me.name)}
          </div>
          <div className="min-w-0 text-left leading-tight">
            <p className="truncate text-sm font-medium">{session.me.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {session.role ? ROLE_LABEL[session.role] : ''}
            </p>
          </div>
          <ChevronsUpDownIcon className="ml-auto opacity-50" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuLabel className="truncate">
          {session.me.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {session.platform ? null : (
          <DropdownMenuItem asChild>
            <Link to="/conta">
              <KeyRoundIcon />
              Minha conta
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={async () => {
            try {
              await session.logout();
              navigate('/login');
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
        >
          <LogOutIcon />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const BOTTOM_ITEMS = [
  { to: '/pedidos/novo', label: 'Novo', icon: PlusCircleIcon },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardListIcon },
  { to: '/clientes', label: 'Clientes', icon: BoxesIcon },
  { to: '/notificacoes', label: 'Avisos', icon: BellIcon },
];

const BottomNav = () => {
  const location = useLocation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      {BOTTOM_ITEMS.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={cn(
            'flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground',
            (item.to === '/pedidos/novo'
              ? location.pathname === item.to
              : isActivePath(location.pathname, item.to)) && 'text-primary',
          )}
        >
          <item.icon className="size-5" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
};
