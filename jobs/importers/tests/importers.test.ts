// T068 [US7] Source importers — research.md R11, data-model §5
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseTwOccupations } from '../src/tw-occupations';
import { parseOnet } from '../src/onet';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const read = (name: string) => readFileSync(path.join(fixtures, name), 'utf8');

describe('parseTwOccupations', () => {
  it('derives level and parent_code from the code hierarchy', () => {
    const { rows, errors } = parseTwOccupations(read('tw-occupations.csv'));
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { code: '21', name: '科學及工程專業人員', level: 2, parent_code: null, source_version: '職業標準分類第7次修正' },
      { code: '215', name: '電力、電子及電信工程專業人員', level: 3, parent_code: '21', source_version: '職業標準分類第7次修正' },
      { code: '2152', name: '電子工程師', level: 4, parent_code: '215', source_version: '職業標準分類第7次修正' },
      { code: '2153', name: '電信工程師', level: 4, parent_code: '215', source_version: '職業標準分類第7次修正' },
    ]);
  });

  it('reports malformed rows (bad code, missing parent, empty code) by line number', () => {
    const { rows, errors } = parseTwOccupations(read('tw-occupations.bad.csv'));
    expect(rows.map((r) => r.code)).toEqual(['21']);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5]);
    for (const e of errors) expect(e.message).toMatch(/[一-鿿]/);
  });
});

describe('parseOnet', () => {
  it('reads occupations with a valid SOC code and the database version', async () => {
    const { occupations } = await parseOnet(path.join(fixtures, 'onet'));
    expect(occupations).toEqual([
      { soc_code: '17-2072.00', title: 'Electronics Engineers, Except Computer', title_zh: null, onet_version: '29.0' },
      { soc_code: '15-2051.00', title: 'Data Scientists', title_zh: null, onet_version: '29.0' },
    ]);
    for (const o of occupations) expect(o.soc_code).toMatch(/^\d{2}-\d{4}\.\d{2}$/);
  });

  it('reads skill elements using the importance (IM) scale only', async () => {
    const { elements } = await parseOnet(path.join(fixtures, 'onet'));
    expect(elements).toEqual([
      { soc_code: '17-2072.00', element_id: '2.B.2.i', element_name: 'Complex Problem Solving', category: 'skill', importance: 4.12 },
      { soc_code: '15-2051.00', element_id: '2.A.1.e', element_name: 'Mathematics', category: 'skill', importance: 4.38 },
    ]);
  });
});
