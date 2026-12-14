// T007 Allowed foreground/background pairs — 004 data-model §3, SC-002
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, readTokens } from '@hunterwebs/core/theme/contrast';

const css = readFileSync(resolve(import.meta.dirname, '../../src/styles/tokens.css'), 'utf8');
const t = readTokens(css);

type Pair = [fg: string, bg: string, min: number];
const pairs: Pair[] = [];
const add = (fgs: string[], bgs: string[], min: number) => {
  for (const fg of fgs) for (const bg of bgs) pairs.push([fg, bg, min]);
};

// Threshold 4.5 (body text)
add(['ink', 'body', 'body-strong'], ['canvas', 'surface-soft', 'surface-card', 'surface-cream-strong'], 4.5);
add(['muted'], ['canvas', 'surface-soft'], 4.5);
add(['coral-deep'], ['canvas'], 4.5);
add(['on-primary'], ['coral-deep', 'coral-press'], 4.5);
add(['body'], ['coral-disabled'], 4.5);
add(['on-dark', 'on-dark-soft'], ['surface-dark', 'surface-dark-elevated', 'surface-dark-soft'], 4.5);
add(['ink', 'surface-dark'], ['coral'], 4.5);
add(['error'], ['canvas'], 4.5);
// Threshold 3 (focus outline, large/decorative text)
add(['coral-deep'], ['canvas'], 3);
add(['muted-soft'], ['canvas'], 3);
add(['coral-deep'], ['surface-cream-strong'], 3); // avatar initial, ≥ 24px

describe('theme contrast', () => {
  it.each(pairs)('%s on %s ≥ %s', (fg, bg, min) => {
    expect(t[fg], `missing token --${fg}`).toBeDefined();
    expect(t[bg], `missing token --${bg}`).toBeDefined();
    const ratio = contrastRatio(t[fg], t[bg]);
    expect(ratio >= min, `${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`).toBe(true);
  });

  // Pairs that fail 4.5 with the real tokens (research R11). The CSS must not use them for text;
  // these assertions stop someone "fixing" the list above without changing the CSS.
  const forbidden: [string, string][] = [
    ['on-primary', 'coral'],
    ['muted', 'surface-card'],
    ['muted', 'surface-cream-strong'],
    ['muted', 'coral-disabled'],
    ['coral-deep', 'surface-soft'],
    ['coral-deep', 'surface-card'],
    ['error', 'surface-card'],
  ];
  it.each(forbidden)('%s on %s stays below 4.5 (not allowed for text)', (fg, bg) => {
    expect(contrastRatio(t[fg], t[bg])).toBeLessThan(4.5);
  });
});
