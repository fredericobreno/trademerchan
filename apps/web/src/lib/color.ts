/**
 * Tenant colors. The CSS uses OKLCH relative colors so the browser derives the
 * dark-mode variant and the text color over each brand color. `textOn` mirrors
 * the CSS rule in JS for tests and previews.
 */

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

/** OKLCH lightness (0..1) of a #RRGGBB color. */
export const oklchLightness = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = toLinear(((n >> 16) & 255) / 255);
  const g = toLinear(((n >> 8) & 255) / 255);
  const b = toLinear((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
};

/** Same threshold as the CSS: white text below lightness 0.62. */
export const LIGHTNESS_THRESHOLD = 0.62;

export const textOn = (hex: string): 'white' | 'black' =>
  oklchLightness(hex) < LIGHTNESS_THRESHOLD ? 'white' : 'black';

/** Text color over a color, computed by the browser. */
export const fgCss = (color: string) =>
  `oklch(from ${color} clamp(0, (${LIGHTNESS_THRESHOLD} - l) * 1000, 1) 0 0)`;

/** Dark-mode variant: keeps the hue, raises lightness, caps chroma. */
export const darkCss = (color: string) =>
  `oklch(from ${color} max(l, 0.72) min(c, 0.18) h)`;

export const brandCss = (primary: string, secondary: string) => `
html:root {
  --brand: ${primary};
  --brand-2: ${secondary};
  --primary: var(--brand);
  --primary-foreground: ${fgCss('var(--brand)')};
  --ring: oklch(from var(--brand) l c h / 0.6);
  --sidebar-primary: var(--primary);
  --sidebar-primary-foreground: var(--primary-foreground);
  --brand-2-foreground: ${fgCss('var(--brand-2)')};
}
html.dark {
  --primary: ${darkCss('var(--brand)')};
  --primary-foreground: ${fgCss('var(--primary)')};
  --brand-2: ${darkCss(secondary)};
}
`;
