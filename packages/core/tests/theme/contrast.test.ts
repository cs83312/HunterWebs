// T006 Contrast math — 004-design-theme research R8
import { describe, expect, it } from 'vitest';
import { contrastRatio, parseHex, readTokens } from '../../theme/contrast';

describe('contrastRatio', () => {
  it('white on black is 21', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });
  it('same colour is 1', () => {
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
  it('white on coral is about 3.3 (fails body text)', () => {
    expect(Math.abs(contrastRatio('#ffffff', '#cc785c') - 3.3)).toBeLessThanOrEqual(0.05);
  });
  it('white on coral-deep is about 5.1', () => {
    expect(Math.abs(contrastRatio('#ffffff', '#a9583e') - 5.1)).toBeLessThanOrEqual(0.1);
  });
  it('is symmetric', () => {
    expect(contrastRatio('#141413', '#faf9f5')).toBe(contrastRatio('#faf9f5', '#141413'));
  });
});

describe('parseHex', () => {
  it('expands short hex', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
  });
  it('rejects non-hex', () => {
    expect(() => parseHex('red')).toThrow();
  });
});

describe('readTokens', () => {
  it('reads hex tokens and skips others', () => {
    const css = ':root { --canvas: #faf9f5; /* x */ --ring: rgba(1,2,3,0.2); --gap: 4px; }';
    expect(readTokens(css)).toEqual({ canvas: '#faf9f5' });
  });
});
