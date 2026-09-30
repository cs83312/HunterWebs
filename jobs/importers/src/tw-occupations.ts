// Taiwan occupation classification importer — research.md R11 (政府資料開放授權條款).
// CSV columns: code,name,source_version. Level = number of digits; parent = code without its last digit.

export interface TwOccupation {
  code: string;
  name: string;
  level: number;
  parent_code: string | null;
  source_version: string;
}

export interface RowError {
  line: number;
  message: string;
}

function splitCsvLine(line: string): string[] {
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
  return out.map((s) => s.trim());
}

export function parseCsv(text: string): { header: string[]; rows: { line: number; cells: Record<string, string> }[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const header = splitCsvLine(lines[0] ?? '');
  const rows = lines.slice(1).flatMap((l, i) =>
    l.trim() === '' ? [] : [{ line: i + 2, cells: Object.fromEntries(splitCsvLine(l).map((v, j) => [header[j], v])) }],
  );
  return { header, rows };
}

export function parseTwOccupations(csv: string): { rows: TwOccupation[]; errors: RowError[] } {
  const { rows: raw } = parseCsv(csv);
  const rows: TwOccupation[] = [];
  const errors: RowError[] = [];
  const known = new Set<string>();

  // Parents come before children in the official file; process in file order.
  for (const { line, cells } of raw) {
    const code = cells.code ?? '';
    const name = cells.name ?? '';
    const sourceVersion = cells.source_version ?? '';
    if (!code) {
      errors.push({ line, message: '代碼不能空白' });
      continue;
    }
    if (!/^\d{1,4}$/.test(code)) {
      errors.push({ line, message: `代碼「${code}」必須是 1–4 位數字` });
      continue;
    }
    if (!name) {
      errors.push({ line, message: `代碼 ${code} 缺少名稱` });
      continue;
    }
    if (!sourceVersion) {
      errors.push({ line, message: `代碼 ${code} 缺少版本（source_version）` });
      continue;
    }
    const level = code.length;
    const parentCandidate = level > 1 ? code.slice(0, -1) : null;
    let parent: string | null = null;
    if (parentCandidate && known.has(parentCandidate)) parent = parentCandidate;
    else if (level >= 3) {
      errors.push({ line, message: `代碼 ${code} 找不到上層代碼 ${parentCandidate}` });
      continue;
    }
    known.add(code);
    rows.push({ code, name, level, parent_code: parent, source_version: sourceVersion });
  }
  return { rows, errors };
}
