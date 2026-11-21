import { crossedBelowMinimum } from './stock.js';

describe('crossedBelowMinimum', () => {
  it('fires only when crossing the minimum', () => {
    expect(crossedBelowMinimum(10, 9, 10)).toBe(true);
    expect(crossedBelowMinimum(9, 8, 10)).toBe(false);
    expect(crossedBelowMinimum(12, 10, 10)).toBe(false);
  });

  it('compares old and new minimum when the minimum changes', () => {
    expect(crossedBelowMinimum(10, 10, 5, 20)).toBe(true);
    expect(crossedBelowMinimum(10, 10, 20, 30)).toBe(false);
  });

  it('never fires with minimum 0', () => {
    expect(crossedBelowMinimum(1, 0, 0)).toBe(false);
  });
});
