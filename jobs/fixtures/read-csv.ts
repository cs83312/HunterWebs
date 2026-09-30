// Reads a consultant-sheet CSV fixture into row objects (quoted fields may contain commas).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function readFixtureCsv(name: string): Record<string, string>[] {
  const [header, ...lines] = readFileSync(path.join(here, name), 'utf8').trim().split(/\r?\n/);
  const keys = splitLine(header);
  return lines.map((line) => Object.fromEntries(splitLine(line).map((v, i) => [keys[i], v])));
}
