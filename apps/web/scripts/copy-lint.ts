// T010 Copy tone lint — 004-design-theme FR-010: calm, no hype. Public pages only (not admin).
// Usage: npm run lint:copy -w apps/web   (exit 1 on violations)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface CopyHit { file: string; line: number; match: string; text: string }

const WEB_ROOT = resolve(import.meta.dirname, '..');
const CJK = /[㐀-鿿]/;
const BANNED = /！|立即|限時|搶|最強|(?<=[㐀-鿿])!/g;

/** Copy candidates: HTML/JSX text nodes, copy attributes, and quoted strings that contain Chinese. */
const SEGMENTS = [
  />([^<>{}]+)</g,
  /\b(?:description|title|aria-label|placeholder)\s*[=:]\s*(["'`])((?:(?!\1).)*)\1/g,
  /(["'`])((?:(?!\1)[^\n])*[㐀-鿿](?:(?!\1)[^\n])*)\1/g,
];

export function lintCopy(files: Record<string, string>): CopyHit[] {
  const hits: CopyHit[] = [];
  for (const [file, text] of Object.entries(files)) {
    const seen = new Set<string>();
    for (const re of SEGMENTS) {
      for (const m of text.matchAll(re)) {
        const segment = m[m.length - 1] ?? '';
        if (!CJK.test(segment)) continue;
        const base = (m.index ?? 0) + m[0].indexOf(segment);
        for (const b of segment.matchAll(BANNED)) {
          const offset = base + (b.index ?? 0);
          const key = `${offset}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const line = text.slice(0, offset).split('\n').length;
          hits.push({ file, line, match: b[0], text: segment.trim() });
        }
      }
    }
  }
  return hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

/** Public copy: src/pages/**\/*.astro and src/components/*.{astro,tsx} (admin/ excluded). */
export function readCopyFiles(root = WEB_ROOT): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (abs: string) => (out[relative(root, abs).replace(/\\/g, '/')] = readFileSync(abs, 'utf8'));
  for (const entry of readdirSync(join(root, 'src/pages'), { recursive: true }) as string[]) {
    if (entry.endsWith('.astro') && !/^admin[\\/]/.test(entry)) add(join(root, 'src/pages', entry));
  }
  for (const entry of readdirSync(join(root, 'src/components'))) {
    if (/\.(astro|tsx)$/.test(entry)) add(join(root, 'src/components', entry));
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hits = lintCopy(readCopyFiles());
  for (const h of hits) console.log(`${h.file}:${h.line}  「${h.match}」 in: ${h.text}`);
  if (hits.length) {
    console.error(`\n${hits.length} copy issue(s). Keep the tone calm: no ！, 立即, 限時, 搶, 最強.`);
    process.exit(1);
  }
  console.log('lint:copy — copy tone OK');
}
