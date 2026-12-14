// Build-time subset of Noto Serif TC (004-design-theme research R2 fallback, T057).
// The serif is only used for display text (headings, wordmark, avatar initials), but the fontsource
// unicode-range shards pull in 230–540 KB per page. After each build this integration:
//   1. collects the characters used in serif text across dist/client HTML and island bundles,
//   2. shrinks every fontsource shard that holds any of them down to just those characters,
//   3. inlines the matching @font-face rules into every page's <head>.
// Every content update triggers a rebuild, so new names and titles are picked up. A character that is
// still missing falls back to Georgia / the system serif (font stack in tokens.css).
// In `astro dev` the full fontsource stylesheet is used instead.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const FONT_CSS = require.resolve('@fontsource/noto-serif-tc/400.css');
const MARKER = '<!-- serif-subset -->';

/** Elements rendered in the display serif (see global.css / tokens.css). */
const SERIF_TAGS = /<(h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
const SERIF_CLASSES = /<([a-z0-9]+)\b[^>]*class="[^"]*\b(?:display-(?:xl|lg|md|sm)|wordmark|avatar-fallback)\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi;
/** Static heading text inside compiled Preact islands: u(`h2`,{children:`…`}) with any quote style. */
const ISLAND_HEADINGS = /\(\s*(["'`])h[123]\1\s*,\s*\{[^{}]*?children:\s*(["'`])((?:(?!\2)[^\\]|\\.)*)\2/g;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text) {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Characters that appear in serif-styled elements of an HTML document. */
export function serifTextFromHtml(html) {
  let out = '';
  for (const re of [SERIF_TAGS, SERIF_CLASSES]) for (const m of html.matchAll(re)) out += decode(m[2]);
  return out;
}

/** Static heading strings from a compiled island bundle. */
export function serifTextFromJs(js) {
  let out = '';
  for (const m of js.matchAll(ISLAND_HEADINGS)) {
    out += m[3].replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }
  return out;
}

/** Parse a CSS unicode-range value into a predicate. */
export function parseUnicodeRange(value) {
  const parts = value.split(',').map((p) => {
    const [a, b] = p.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
  return (cp) => parts.some(([a, b]) => cp >= a && cp <= b);
}

/** fontsource @font-face blocks: woff2 file path and unicode-range. */
export function parseFontFaces(css, baseDir) {
  const faces = [];
  for (const block of css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)) {
    const src = /url\((\.\/files\/[^)]+\.woff2)\)/.exec(block[1]);
    const range = /unicode-range:\s*([^;]+);/.exec(block[1]);
    if (src && range) faces.push({ file: join(baseDir, src[1]), inRange: parseUnicodeRange(range[1]) });
  }
  return faces;
}

const toRange = (cps) => cps.map((cp) => `U+${cp.toString(16)}`).join(',');

function walk(dir, ext, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, ext, out);
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

export default function serifSubset() {
  let base = '';
  return {
    name: 'hunterwebs:serif-subset',
    hooks: {
      'astro:config:setup': ({ command, injectScript, config }) => {
        base = (config.base ?? '/').replace(/\/$/, '');
        if (command === 'dev') injectScript('page-ssr', "import '@fontsource/noto-serif-tc/400.css';");
      },
      'astro:build:done': async ({ dir, logger }) => {
        const { default: subsetFont } = await import('subset-font');
        const root = fileURLToPath(dir);
        const htmlFiles = walk(root, '.html');
        const jsFiles = walk(join(root, '_astro'), '.js');

        let text = '';
        for (const f of htmlFiles) text += serifTextFromHtml(readFileSync(f, 'utf8'));
        for (const f of jsFiles) text += serifTextFromJs(readFileSync(f, 'utf8'));
        const used = [...new Set([...text].map((c) => c.codePointAt(0)))].filter((cp) => cp > 0x20).sort((a, b) => a - b);

        const faces = parseFontFaces(readFileSync(FONT_CSS, 'utf8'), dirname(FONT_CSS));
        mkdirSync(join(root, '_astro'), { recursive: true });
        const rules = [];
        let bytes = 0;
        for (const face of faces) {
          const cps = used.filter((cp) => face.inRange(cp));
          if (cps.length === 0) continue;
          const buf = await subsetFont(readFileSync(face.file), String.fromCodePoint(...cps), { targetFormat: 'woff2' });
          const name = `serif-${createHash('sha256').update(buf).digest('hex').slice(0, 10)}.woff2`;
          writeFileSync(join(root, '_astro', name), buf);
          bytes += buf.length;
          rules.push(
            `@font-face{font-family:'Noto Serif TC';font-style:normal;font-weight:400;font-display:swap;` +
              `src:url(${base}/_astro/${name}) format('woff2');unicode-range:${toRange(cps)}}`,
          );
        }

        const style = `${MARKER}<style>${rules.join('')}</style>`;
        for (const f of htmlFiles) {
          const html = readFileSync(f, 'utf8');
          if (html.includes(MARKER) || !html.includes('</head>')) continue;
          writeFileSync(f, html.replace('</head>', `${style}</head>`));
        }
        logger.info(`Noto Serif TC: ${used.length} characters → ${rules.length} files, ${Math.round(bytes / 1024)} KB total`);
      },
    },
  };
}
