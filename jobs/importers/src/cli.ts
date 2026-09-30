// Imports source data into the competency database:
//   npx tsx jobs/importers/src/cli.ts tw <occupations.csv>
//   npx tsx jobs/importers/src/cli.ts onet <O*NET text release directory>
import { readFile } from 'node:fs/promises';
import { serverDb } from '../../shared/env';
import { parseOnet } from './onet';
import { parseTwOccupations } from './tw-occupations';

const [kind, source] = process.argv.slice(2);
if (!kind || !source) {
  console.error('usage: cli.ts tw <csv> | onet <dir>');
  process.exit(2);
}
const db = serverDb(process.env);

async function upsert(table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

if (kind === 'tw') {
  const { rows, errors } = parseTwOccupations(await readFile(source, 'utf8'));
  for (const e of errors) console.error(`第 ${e.line} 列：${e.message}`);
  await upsert('occupations_tw', rows, 'code');
  console.log(JSON.stringify({ imported: rows.length, errors: errors.length }));
} else if (kind === 'onet') {
  const { occupations, elements, errors, version } = await parseOnet(source);
  for (const e of errors) console.error(e);
  await upsert('onet_occupations', occupations, 'soc_code');
  await upsert('onet_elements', elements, 'soc_code,element_id');
  console.log(JSON.stringify({ version, occupations: occupations.length, elements: elements.length, errors: errors.length }));
} else {
  console.error(`unknown kind ${kind}`);
  process.exit(2);
}
