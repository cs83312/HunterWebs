// WCAG 2.x contrast helpers for the design tokens (004-design-theme, research R8).

export type Rgb = [number, number, number];

/** Parse `#rgb` or `#rrggbb` into 0–255 channels. */
export function parseHex(hex: string): Rgb {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`not a hex colour: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

/** WCAG relative luminance of an sRGB colour. */
export function relativeLuminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast ratio between two hex colours, 1–21. */
export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(parseHex(fg));
  const b = relativeLuminance(parseHex(bg));
  const [l1, l2] = a >= b ? [a, b] : [b, a];
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Read `--name: #hex;` declarations from CSS text. Non-hex values are ignored. */
export function readTokens(cssText: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g;
  for (const m of cssText.matchAll(re)) {
    if (!(m[1] in out)) out[m[1]] = m[2];
  }
  return out;
}
