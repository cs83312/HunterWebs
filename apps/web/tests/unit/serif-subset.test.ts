// T057 Build-time serif subset — 004 research R2 fallback
import { describe, expect, it } from 'vitest';
import {
  parseFontFaces,
  parseUnicodeRange,
  serifTextFromHtml,
  serifTextFromJs,
} from '../../integrations/serif-subset.mjs';

describe('serifTextFromHtml', () => {
  it('takes headings and serif classes, not body text', () => {
    const html =
      '<h1 class="display-md">林雅婷</h1><p>內文不要</p><a class="wordmark brand" href="/">HunterWebs</a>' +
      '<span class="avatar avatar-fallback" aria-hidden="true">陳</span><p class="display-sm">王小明</p>';
    const text = serifTextFromHtml(html);
    expect(text).toContain('林雅婷');
    expect(text).toContain('HunterWebs');
    expect(text).toContain('陳');
    expect(text).toContain('王小明');
    expect(text).not.toContain('內文');
  });
  it('strips nested tags and decodes entities', () => {
    expect(serifTextFromHtml('<h2>A &amp; <br />B&#x6797;</h2>')).toBe('A & B林');
  });
});

describe('serifTextFromJs', () => {
  it('reads static island headings in any quote style', () => {
    const js = 'u(`h2`,{children:`你的職涯定位`}),u("h3",{children:"推薦"}),u(`p`,{children:`不要`})';
    expect(serifTextFromJs(js)).toBe('你的職涯定位推薦');
  });
});

describe('parseUnicodeRange', () => {
  it('handles single code points and ranges', () => {
    const inRange = parseUnicodeRange('U+3401,U+3d18-3d19');
    expect(inRange(0x3401)).toBe(true);
    expect(inRange(0x3d19)).toBe(true);
    expect(inRange(0x3d1a)).toBe(false);
  });
});

describe('parseFontFaces', () => {
  it('reads woff2 file and range per @font-face', () => {
    const css =
      "@font-face { src: url(./files/a-0-400-normal.woff2) format('woff2'), url(./files/a.woff) format('woff'); unicode-range: U+41-5a; }";
    const faces = parseFontFaces(css, '/fonts');
    expect(faces).toHaveLength(1);
    expect(faces[0].file.replace(/\\/g, '/')).toBe('/fonts/files/a-0-400-normal.woff2');
    expect(faces[0].inRange(0x42)).toBe(true);
  });
});
