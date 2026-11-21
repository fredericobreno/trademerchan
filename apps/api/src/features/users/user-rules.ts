import { type Role, roleBelow } from 'shared';

export type TargetUser = {
  isAdmin: boolean;
  memberships: { branchId: string; role: Role }[];
};

/**
 * Name, e-mail, CPF and deactivation belong to the account: only when every
 * role of the user is below the actor's (ADMINs are never managed here).
 */
export const canEditAccount = (actorRole: Role, user: TargetUser) =>
  !user.isAdmin && user.memberships.every((m) => roleBelow(m.role, actorRole));

/**
 * Role changes and removal in a scope: company (any branch) or one branch,
 * where the user must have a role below the actor's.
 */
export const canManageIn = (
  actorRole: Role,
  user: TargetUser,
  branchId: string | null,
) => {
  if (user.isAdmin) return false;
  if (branchId === null) return true;
  const m = user.memberships.find((x) => x.branchId === branchId);
  return m ? roleBelow(m.role, actorRole) : false;
};

export const canAssign = (actorRole: Role, role: Role) =>
  roleBelow(role, actorRole);
