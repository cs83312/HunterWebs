// Validates one row of the consultant sheet — contracts/consultant-sheet.md, data-model.md §1.
// Errors are Traditional Chinese because sheet-sync writes them back to the sheet for the consultant to fix.

export const CAREER_LEVELS = ['junior', 'mid', 'senior', 'executive'] as const;
export type CareerLevel = (typeof CAREER_LEVELS)[number];
export type ConsultantStatus = 'active' | 'paused';

export const SLUG_RE = /^[a-z0-9-]{3,40}$/;
export const LINE_URL_RE = /^https:\/\/(line\.me|lin\.ee)\//;

export interface ConsultantInput {
  slug: string;
  name: string;
  photo: string | null;
  specialties: string[];
  regions: string[];
  careerLevels: CareerLevel[];
  serviceHours: string;
  bio: string;
  lineUrl: string | null;
  lineId: string | null;
  status: ConsultantStatus;
  sortOrder: number;
}

export interface ConsultantLists {
  specialties: string[];
  regions: string[];
}

export type ConsultantRowResult =
  | { ok: true; value: ConsultantInput; warnings: string[] }
  | { ok: false; errors: string[] };

const STATUS: Record<string, ConsultantStatus> = { 上線: 'active', 暫停: 'paused' };

/** Splits a multi-value cell on 、 or , and trims each item. */
export function splitList(cell: string | undefined): string[] {
  return (cell ?? '')
    .split(/[、,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Length in characters (code points), so 中文 counts one per character. */
const len = (s: string) => [...s].length;

export function parseConsultantRow(row: Record<string, string>, lists: ConsultantLists): ConsultantRowResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const cell = (key: string) => (row[key] ?? '').trim();

  const slug = cell('slug');
  if (!SLUG_RE.test(slug)) errors.push('slug：只能使用小寫英文、數字和「-」，長度 3–40 字元');

  const name = cell('name');
  if (len(name) < 1 || len(name) > 20) errors.push('name：姓名必須是 1–20 字');

  const bio = cell('bio');
  if (len(bio) > 300) errors.push(`bio：簡介最多 300 字（目前 ${len(bio)} 字）`);

  const serviceHours = cell('service_hours');
  if (len(serviceHours) > 60) errors.push(`service_hours：服務時間最多 60 字（目前 ${len(serviceHours)} 字）`);

  const specialties = splitList(row.specialties);
  if (specialties.length === 0) errors.push('specialties：至少要填一個專業領域');
  for (const code of specialties) {
    if (!lists.specialties.includes(code)) errors.push(`specialties：「${code}」不在清單中`);
  }

  const regions = splitList(row.regions);
  if (regions.length === 0) errors.push('regions：至少要填一個服務地區');
  for (const code of regions) {
    if (!lists.regions.includes(code)) errors.push(`regions：「${code}」不在清單中`);
  }

  const careerLevels = splitList(row.career_levels);
  if (careerLevels.length === 0) errors.push('career_levels：至少要填一個職級');
  for (const level of careerLevels) {
    if (!(CAREER_LEVELS as readonly string[]).includes(level)) {
      errors.push(`career_levels：「${level}」不是有效的職級，只能填 junior、mid、senior、executive`);
    }
  }

  const status = STATUS[cell('status')];
  if (!status) errors.push('status：只能填「上線」或「暫停」');

  const lineIdRaw = cell('line_id');
  if (lineIdRaw && !lineIdRaw.startsWith('@')) errors.push('line_id：LINE ID 必須以「@」開頭');

  // A malformed LINE URL is not fatal: the button falls back to the company LINE (FR-005).
  const lineUrlRaw = cell('line_url');
  let lineUrl: string | null = null;
  if (lineUrlRaw) {
    if (LINE_URL_RE.test(lineUrlRaw)) lineUrl = lineUrlRaw;
    else warnings.push('line_url：網址必須以 https://line.me/ 或 https://lin.ee/ 開頭，預約按鈕暫時改導向公司官方 LINE');
  }

  const sortRaw = cell('sort_order');
  const sortOrder = sortRaw === '' ? 0 : Number(sortRaw);
  if (!Number.isInteger(sortOrder)) errors.push('sort_order：排序必須是整數');

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    warnings,
    value: {
      slug,
      name,
      photo: cell('photo') || null,
      specialties,
      regions,
      careerLevels: careerLevels as CareerLevel[],
      serviceHours,
      bio,
      lineUrl,
      lineId: lineIdRaw || null,
      status: status!,
      sortOrder,
    },
  };
}
