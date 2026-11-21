/**
 * Fixed ids for the dev/test seed, so the seed is idempotent and tests can
 * refer to the same records. Same personas as the prototype.
 */
const id = (group: number, n: number) =>
  `0195f0a0-${String(group).padStart(4, '0')}-7000-8000-${String(n).padStart(12, '0')}`;

export const SEED = {
  tenants: { aurora: id(1, 1), boaSafra: id(1, 2), horizonte: id(1, 3) },
  id,
};
