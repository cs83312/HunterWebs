// T009 Hard-coded colour scan — 004 SC-001
import { describe, expect, it } from 'vitest';
import { findHardcodedColors, readSourceFiles } from '../../scripts/no-hardcoded-colors';

describe('findHardcodedColors', () => {
  it('finds a hex colour', () => {
    expect(findHardcodedColors({ 'src/a.css': '.x { color: #0f4c5c; }' })).toEqual([
      { file: 'src/a.css', line: 1, match: '#0f4c5c' },
    ]);
  });
  it('finds rgb() and hsl()', () => {
    const hits = findHardcodedColors({ 'src/a.css': 'a{color:rgb(0 0 0)}\nb{color:hsla(0,0%,0%,1)}' });
    expect(hits.map((h) => h.match)).toEqual(['rgb(', 'hsla(']);
  });
  it('ignores HTML entities, tokens.css and allow-listed QR colours', () => {
    expect(
      findHardcodedColors({
        'src/x.astro': '<p>&#123;</p>',
        'src/styles/tokens.css': '--canvas: #faf9f5;',
        'src/components/BookingLink.astro': "color: '#000000'",
      }),
    ).toEqual([]);
  });
  it('real src/ has no hard-coded colours', () => {
    expect(findHardcodedColors(readSourceFiles())).toEqual([]);
  });
});
