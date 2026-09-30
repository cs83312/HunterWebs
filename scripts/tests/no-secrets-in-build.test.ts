// T076 Built site must not contain server-side secrets — constitution "技術與營運限制"
// Run after `npm run build -w apps/web`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dist = path.join(root, 'apps/web/dist');
config({ path: path.join(root, 'apps/web/.env.test') });

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else yield p;
  }
}

describe('build output', () => {
  it('exists (run `npm run build -w apps/web` first)', () => {
    expect(existsSync(dist)).toBe(true);
  });

  it('contains no service-role key, service_role marker, or Google private key', () => {
    if (!existsSync(dist)) return;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const offenders: string[] = [];
    for (const file of files(dist)) {
      const text = readFileSync(file, 'utf8');
      if (serviceKey && text.includes(serviceKey)) offenders.push(`${file}: SUPABASE_SERVICE_ROLE_KEY value`);
      if (/service_role/.test(text)) offenders.push(`${file}: "service_role"`);
      if (/-----BEGIN (RSA )?PRIVATE KEY-----|"private_key"\s*:/.test(text)) offenders.push(`${file}: private key`);
    }
    expect(offenders).toEqual([]);
  });
});
