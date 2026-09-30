// O*NET importer — research.md R11 (O*NET, CC BY 4.0: the site must credit O*NET).
// Reads the tab-delimited text release: "Occupation Data.txt", "Skills.txt" (+ optional Knowledge / Work Styles),
// and VERSION.txt ("version: 29.0").
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export interface OnetOccupation {
  soc_code: string;
  title: string;
  title_zh: string | null;
  onet_version: string;
}

export interface OnetElement {
  soc_code: string;
  element_id: string;
  element_name: string;
  category: 'skill' | 'knowledge' | 'work_style';
  importance: number;
}

const SOC = /^\d{2}-\d{4}\.\d{2}$/;

const ELEMENT_FILES: [string, OnetElement['category']][] = [
  ['Skills.txt', 'skill'],
  ['Knowledge.txt', 'knowledge'],
  ['Work Styles.txt', 'work_style'],
];

function parseTsv(text: string): Record<string, string>[] {
  const [header, ...lines] = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const keys = header.split('\t');
  return lines.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [keys[i], v.trim()])));
}

export async function parseOnet(dir: string): Promise<{
  version: string;
  occupations: OnetOccupation[];
  elements: OnetElement[];
  errors: string[];
}> {
  const versionText = await readFile(path.join(dir, 'VERSION.txt'), 'utf8');
  const version = /version:\s*([\d.]+)/i.exec(versionText)?.[1];
  if (!version) throw new Error('VERSION.txt 缺少版本號，例如「version: 29.0」');

  const errors: string[] = [];
  const occupations: OnetOccupation[] = [];
  for (const r of parseTsv(await readFile(path.join(dir, 'Occupation Data.txt'), 'utf8'))) {
    const soc = r['O*NET-SOC Code'];
    if (!SOC.test(soc ?? '')) {
      errors.push(`Occupation Data：SOC 代碼「${soc}」格式錯誤`);
      continue;
    }
    occupations.push({ soc_code: soc, title: r.Title, title_zh: null, onet_version: version });
  }
  const socs = new Set(occupations.map((o) => o.soc_code));

  const elements: OnetElement[] = [];
  for (const [file, category] of ELEMENT_FILES) {
    const p = path.join(dir, file);
    if (!existsSync(p)) continue;
    for (const r of parseTsv(await readFile(p, 'utf8'))) {
      // Only the importance scale (IM); level (LV) is not used for competency profiles.
      if (r['Scale ID'] !== 'IM') continue;
      const soc = r['O*NET-SOC Code'];
      if (!socs.has(soc)) continue;
      const importance = Number(r['Data Value']);
      if (!Number.isFinite(importance)) {
        errors.push(`${file}：${soc} ${r['Element ID']} 的數值不是數字`);
        continue;
      }
      elements.push({ soc_code: soc, element_id: r['Element ID'], element_name: r['Element Name'], category, importance });
    }
  }
  return { version, occupations, elements, errors };
}
