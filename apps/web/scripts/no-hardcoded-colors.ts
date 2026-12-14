// T009 Hard-coded colour scan — 004-design-theme SC-001. Styles must use tokens.css variables.
// Usage: npm run lint:colors -w apps/web   (exit 1 on violations)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface ColorHit { file: string; line: number; match: string }

const WEB_ROOT = resolve(import.meta.dirname, '..');
const PATTERNS = [/(?<![&\w])#[0-9a-fA-F]{3,8}\b/g, /\brgba?\(/g, /\bhsla?\(/g];
const EXCLUDE = new Set(['src/styles/tokens.css']);

/** Allowed literals per file (path relative to apps/web, forward slashes). */
const ALLOW: Record<string, { values: string[]; reason: string }> = {
  'src/components/BookingLink.astro': { values: ['#000', '#fff', '#000000', '#ffffff'], reason: 'QR Code 需要純黑白才能被掃描' },
  'src/lib/booking.ts': { values: ['#000', '#fff', '#000000', '#ffffff'], reason: 'QR Code 需要純黑白才能被掃描' },
  'src/layouts/BaseLayout.astro': { values: ['#faf9f5'], reason: 'meta theme-color 不能使用 CSS 變數' },
};

/** Find hard-coded colours. `files` maps a path relative to apps/web to its text. */
export function findHardcodedColors(files: Record<string, string>): ColorHit[] {
  const hits: ColorHit[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (EXCLUDE.has(file)) continue;
    const allow = ALLOW[file]?.values.map((v) => v.toLowerCase()) ?? [];
    text.split(/\r?\n/).forEach((lineText, i) => {
      for (const re of PATTERNS) {
        for (const m of lineText.matchAll(re)) {
          if (allow.includes(m[0].toLowerCase())) continue;
          hits.push({ file, line: i + 1, match: m[0] });
        }
      }
    });
  }
  return hits;
}

/** Read every src/**\/*.{css,astro,tsx} file under apps/web. */
export function readSourceFiles(root = WEB_ROOT): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of readdirSync(join(root, 'src'), { recursive: true }) as string[]) {
    if (!/\.(css|astro|tsx)$/.test(entry)) continue;
    const abs = join(root, 'src', entry);
    out[relative(root, abs).replace(/\\/g, '/')] = readFileSync(abs, 'utf8');
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hits = findHardcodedColors(readSourceFiles());
  for (const h of hits) console.log(`${h.file}:${h.line}  ${h.match}`);
  if (hits.length) {
    console.error(`\n${hits.length} hard-coded colour(s). Use variables from src/styles/tokens.css.`);
    process.exit(1);
  }
  console.log('lint:colors — no hard-coded colours');
}
