import { effectiveRole, enterableBranchIds } from './roles.js';

const user = {
  isAdmin: false,
  memberships: [
    { branchId: 'b1', role: 'OPERATOR' as const, branchActive: true },
    { branchId: 'b2', role: 'BRANCH_ADMIN' as const, branchActive: true },
    { branchId: 'b4', role: 'OPERATOR' as const, branchActive: false },
  ],
};

describe('effectiveRole', () => {
  it('gives ADMIN everywhere to admins', () => {
    const admin = { isAdmin: true, memberships: [] };
    expect(effectiveRole(admin, null)).toBe('ADMIN');
    expect(effectiveRole(admin, 'b4')).toBe('ADMIN');
  });

  it('uses the membership role of the branch', () => {
    expect(effectiveRole(user, 'b1')).toBe('OPERATOR');
    expect(effectiveRole(user, 'b2')).toBe('BRANCH_ADMIN');
  });

  it('has no role without membership, in an inactive branch or in the company context', () => {
    expect(effectiveRole(user, 'b3')).toBeNull();
    expect(effectiveRole(user, 'b4')).toBeNull();
    expect(effectiveRole(user, null)).toBeNull();
  });

  it('lists only active branches', () => {
    expect(enterableBranchIds(user)).toEqual(['b1', 'b2']);
  });
});
