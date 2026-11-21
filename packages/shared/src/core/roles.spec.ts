import { ROLES, roleAtLeast, roleBelow, rolesBelow } from './roles.js';

describe('roles', () => {
  it('orders roles from OPERATOR to SUPER_ADMIN', () => {
    expect(ROLES).toEqual([
      'OPERATOR',
      'BACK_OFFICE',
      'BRANCH_ADMIN',
      'ADMIN',
      'SUPER_ADMIN',
    ]);
  });

  it('roleAtLeast holds for every pair by rank', () => {
    ROLES.forEach((role, i) => {
      ROLES.forEach((min, j) => {
        expect(roleAtLeast(role, min)).toBe(i >= j);
        expect(roleBelow(role, min)).toBe(i < j);
      });
    });
  });

  it('rolesBelow never includes the role itself', () => {
    expect(rolesBelow('BRANCH_ADMIN')).toEqual(['OPERATOR', 'BACK_OFFICE']);
    expect(rolesBelow('OPERATOR')).toEqual([]);
  });
});
