import { canAssign, canEditAccount, canManageIn } from './user-rules.js';

const fabio = {
  isAdmin: false,
  memberships: [
    { branchId: 'centro', role: 'OPERATOR' as const },
    { branchId: 'norte', role: 'BRANCH_ADMIN' as const },
  ],
};

describe('user management rules', () => {
  it('BRANCH_ADMIN of Centro cannot edit the account of a BRANCH_ADMIN elsewhere', () => {
    expect(canEditAccount('BRANCH_ADMIN', fabio)).toBe(false);
    expect(canEditAccount('ADMIN', fabio)).toBe(true);
  });

  it('but can change his role in Centro, not in Norte', () => {
    expect(canManageIn('BRANCH_ADMIN', fabio, 'centro')).toBe(true);
    expect(canManageIn('BRANCH_ADMIN', fabio, 'norte')).toBe(false);
  });

  it('never manages ADMINs nor the same role', () => {
    expect(canManageIn('ADMIN', { isAdmin: true, memberships: [] }, null)).toBe(
      false,
    );
    expect(canAssign('BRANCH_ADMIN', 'BRANCH_ADMIN')).toBe(false);
    expect(canAssign('BRANCH_ADMIN', 'BACK_OFFICE')).toBe(true);
    expect(canAssign('ADMIN', 'BRANCH_ADMIN')).toBe(true);
  });
});
