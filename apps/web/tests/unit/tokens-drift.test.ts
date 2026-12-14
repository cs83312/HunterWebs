// T008 Site tokens must equal the design system tokens — quickstart Q1, research R1
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const read = (rel: string) =>
  readFileSync(resolve(import.meta.dirname, rel), 'utf8').replace(/\r\n/g, '\n');

it('tokens.css matches HunterWeb 設計規範/tokens.css', () => {
  const site = read('../../src/styles/tokens.css');
  const design = read('../../../../HunterWeb 設計規範/tokens.css');
  expect(site === design, 'tokens.css 與設計規範不一致，請執行 npm run tokens:sync -w apps/web').toBe(true);
});
