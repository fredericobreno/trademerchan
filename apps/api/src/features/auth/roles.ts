import type { Role } from 'shared';

export type RoleSource = {
  isAdmin: boolean;
  memberships: { branchId: string; role: Role; branchActive: boolean }[];
};

/**
 * Role of a user in a branch. ADMIN is ADMIN everywhere, including inactive
 * branches and the company context. Other roles exist only in active branches
 * where the user has a membership.
 */
export const effectiveRole = (
  user: RoleSource,
  branchId: string | null,
): Role | null => {
  if (user.isAdmin) return 'ADMIN';
  if (!branchId) return null;
  const membership = user.memberships.find((m) => m.branchId === branchId);
  return membership?.branchActive ? membership.role : null;
};

/** Branches the user can enter (ADMIN: all; others: active memberships). */
export const enterableBranchIds = (user: RoleSource) =>
  user.memberships.filter((m) => m.branchActive).map((m) => m.branchId);
