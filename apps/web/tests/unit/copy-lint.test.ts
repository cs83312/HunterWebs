// T010 Copy tone lint — 004 FR-010
import { describe, expect, it } from 'vitest';
import { lintCopy, readCopyFiles } from '../../scripts/copy-lint';

describe('lintCopy', () => {
  it('flags hype words and full-width exclamation', () => {
    const hits = lintCopy({ 'src/pages/a.astro': '<p>立即預約！</p>' });
    expect(hits.map((h) => h.match)).toEqual(['立即', '！']);
  });
  it('flags a half-width ! right after Chinese', () => {
    expect(lintCopy({ 'src/pages/a.astro': '<p>快來看!</p>' }).map((h) => h.match)).toEqual(['!']);
  });
  it('ignores code', () => {
    expect(lintCopy({ 'src/components/a.tsx': 'if (a !== b) return;' })).toEqual([]);
  });
  it('checks copy attributes', () => {
    const hits = lintCopy({ 'src/pages/a.astro': '<BaseLayout description="限時優惠">' });
    expect(hits.map((h) => h.match)).toEqual(['限時']);
  });
  it('real public pages pass', () => {
    expect(lintCopy(readCopyFiles())).toEqual([]);
  });
});
