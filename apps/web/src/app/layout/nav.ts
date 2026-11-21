import {
  ArrowLeftRightIcon,
  BellIcon,
  BoxesIcon,
  Building2Icon,
  ClipboardListIcon,
  FileSpreadsheetIcon,
  HistoryIcon,
  type LucideIcon,
  NetworkIcon,
  PackageIcon,
  PaletteIcon,
  PlusCircleIcon,
  StoreIcon,
  TagIcon,
  TriangleAlertIcon,
  UsersIcon,
  WarehouseIcon,
  WrenchIcon,
} from 'lucide-react';
import { type Role, roleAtLeast } from 'shared';

export type NavContext = { platform: boolean; branchId: string | null };

export type NavItem = { to: string; label: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

export const navFor = (role: Role | null, session: NavContext): NavGroup[] => {
  if (!role) return [];

  if (session.platform) {
    return [
      {
        label: 'Plataforma',
        items: [
          {
            to: '/plataforma/empresas',
            label: 'Empresas',
            icon: Building2Icon,
          },
        ],
      },
    ];
  }

  if (session.branchId === null) {
    return [
      {
        label: 'Cadastros da empresa',
        items: [
          { to: '/empresa/filiais', label: 'Filiais', icon: StoreIcon },
          {
            to: '/empresa/grupos',
            label: 'Grupos de filiais',
            icon: NetworkIcon,
          },
          { to: '/empresa/produtos', label: 'Produtos', icon: PackageIcon },
          { to: '/empresa/marcas', label: 'Marcas', icon: TagIcon },
          { to: '/empresa/usuarios', label: 'Usuários', icon: UsersIcon },
        ],
      },
      {
        label: 'Estoque',
        items: [
          {
            to: '/empresa/transferencias',
            label: 'Transferências',
            icon: ArrowLeftRightIcon,
          },
          {
            to: '/empresa/motivos',
            label: 'Motivos de saída',
            icon: WrenchIcon,
          },
        ],
      },
      {
        label: 'Empresa',
        items: [
          {
            to: '/empresa/importacao',
            label: 'Importação',
            icon: FileSpreadsheetIcon,
          },
          { to: '/empresa/auditoria', label: 'Auditoria', icon: HistoryIcon },
          {
            to: '/empresa/white-label',
            label: 'White-label',
            icon: PaletteIcon,
          },
        ],
      },
    ];
  }

  const groups: NavGroup[] = [
    {
      label: 'Pedidos',
      items: [
        { to: '/pedidos/novo', label: 'Novo pedido', icon: PlusCircleIcon },
        {
          to: '/pedidos',
          label: role === 'OPERATOR' ? 'Meus pedidos' : 'Pedidos',
          icon: ClipboardListIcon,
        },
      ],
    },
  ];

  if (roleAtLeast(role, 'BACK_OFFICE')) {
    groups.push({
      label: 'Estoque',
      items: [
        { to: '/estoque', label: 'Estoque', icon: WarehouseIcon },
        {
          to: '/estoque/abaixo-do-minimo',
          label: 'Abaixo do mínimo',
          icon: TriangleAlertIcon,
        },
      ],
    });
  }

  const cadastros: NavItem[] = [
    { to: '/clientes', label: 'Clientes', icon: BoxesIcon },
  ];
  if (roleAtLeast(role, 'BRANCH_ADMIN')) {
    cadastros.push(
      { to: '/produtos', label: 'Produtos', icon: PackageIcon },
      { to: '/marcas', label: 'Marcas', icon: TagIcon },
      { to: '/usuarios', label: 'Usuários', icon: UsersIcon },
    );
  }
  groups.push({ label: 'Cadastros', items: cadastros });
  groups.push({
    label: 'Conta',
    items: [{ to: '/notificacoes', label: 'Notificações', icon: BellIcon }],
  });
  return groups;
};

export const homeFor = (_role: Role | null, session: NavContext) => {
  if (session.platform) return '/plataforma/empresas';
  if (session.branchId === null) return '/empresa/filiais';
  return '/pedidos';
};
