export const ROLES = [
  'OPERATOR',
  'BACK_OFFICE',
  'BRANCH_ADMIN',
  'ADMIN',
  'SUPER_ADMIN',
] as const;

export type Role = (typeof ROLES)[number];

export const BRANCH_ROLES = [
  'OPERATOR',
  'BACK_OFFICE',
  'BRANCH_ADMIN',
] as const;

export type BranchRole = (typeof BRANCH_ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  BRANCH_ADMIN: 'Admin da filial',
  BACK_OFFICE: 'Back office',
  OPERATOR: 'Vendedor',
};

const rank = (role: Role) => ROLES.indexOf(role);

export const roleAtLeast = (role: Role, min: Role) => rank(role) >= rank(min);

export const roleBelow = (role: Role, than: Role) => rank(role) < rank(than);

export const rolesBelow = (role: Role): Role[] =>
  ROLES.filter((r) => roleBelow(r, role));

export const isBranchRole = (role: Role): role is BranchRole =>
  (BRANCH_ROLES as readonly Role[]).includes(role);
