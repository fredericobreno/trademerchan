import { describe, expect, it } from 'vitest';
import { brandCss, oklchLightness, textOn } from './color';

describe('tenant colors', () => {
  it('computes OKLCH lightness', () => {
    expect(oklchLightness('#ffffff')).toBeCloseTo(1, 3);
    expect(oklchLightness('#000000')).toBeCloseTo(0, 3);
  });

  it.each([
    ['#ffffff', 'black'],
    ['#fde047', 'black'],
    ['#a3e635', 'black'],
    ['#000000', 'white'],
    ['#c2410c', 'white'],
    ['#1e3a8a', 'white'],
    ['#15803d', 'white'],
  ])('uses %s → %s text', (color, expected) => {
    expect(textOn(color)).toBe(expected);
  });

  it('derives the dark mode from the chosen colors', () => {
    const css = brandCss('#c2410c', '#1e3a8a');
    expect(css).toContain('--brand: #c2410c');
    expect(css).toContain('max(l, 0.72)');
  });
});
