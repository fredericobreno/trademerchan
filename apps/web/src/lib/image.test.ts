import { describe, expect, it } from 'vitest';
import { fitScale } from './image';

describe('fitScale', () => {
  it('keeps images that already fit', () => {
    expect(fitScale(1680, 1050)).toBe(1);
    expect(fitScale(800, 600)).toBe(1);
  });

  it('shrinks a 3000x2000 image to fit 1680x1050', () => {
    const scale = fitScale(3000, 2000);
    expect(Math.round(3000 * scale)).toBe(1575);
    expect(Math.round(2000 * scale)).toBe(1050);
  });
});
