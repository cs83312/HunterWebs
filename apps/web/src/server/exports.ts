// POST /api/exports (admin) — contracts/http-api.md, FR-026, FR-027, FR-036, SC-008.
// Only aggregates leave the database: nothing from the private schema, no visitor/session ids.
import type { SupabaseClient } from '@supabase/supabase-js';
import { maskSmallCells } from '@hunterwebs/core/privacy/mask';
import type { Cell } from '@hunterwebs/core/google/sheets';
import { staffFromRequest } from './auth';
import { apiError, invalidRequest, json, readJson, storeUnavailable } from './http';

export const EXPORT_KINDS = ['daily_metrics', 'assessment_stats', 'aptitude_stats', 'b2b_report'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

export interface SheetsWriter {
  writeTab(tab: string, rows: Cell[][]): Promise<{ sheetUrl: string }>;
}

export interface ExportsDeps {
  db: SupabaseClient;
  sheets: SheetsWriter | null;
  now: () => Date;
}

interface Table {
  header: string[];
  rows: Cell[][];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const METRIC_LABEL: Record<string, string> = {
  visits: '造訪數',
  assessment_start: '問卷開始',
  assessment_complete: '問卷完成',
  aptitude_start: '測驗開始',
  aptitude_complete: '測驗完成',
  booking_click: '預約點擊',
  article_view: '文章瀏覽',
};

const DIM_LABEL: Record<string, string> = {
  all: '全站',
  campaign: '廣告活動',
  consultant: '顧問',
  article: '文章',
  region: '地區',
};

async function smallCellThreshold(db: SupabaseClient): Promise<number> {
  const { data } = await db.from('site_settings').select('small_cell_threshold').eq('id', 1).single();
  return Number(data?.small_cell_threshold ?? 5);
}

async function dailyMetrics(db: SupabaseClient, from: string, to: string): Promise<Table> {
  const { data, error } = await db
    .schema('analytics')
    .from('daily_metrics')
    .select('day, metric, dim_key, dim_value, value')
    .gte('day', from)
    .lte('day', to)
    .order('day')
    .order('metric')
    .order('dim_key')
    .order('dim_value');
  if (error) throw error;
  return {
    header: ['日期', '指標', '維度', '維度值', '數值'],
    rows: data.map((r) => [r.day, METRIC_LABEL[r.metric] ?? r.metric, DIM_LABEL[r.dim_key] ?? r.dim_key, r.dim_value, r.value]),
  };
}

async function assessmentStats(db: SupabaseClient, from: string, to: string): Promise<Table> {
  // Anonymous tables only: assessments and recommendations (never private.contacts).
  const { data, error } = await db
    .from('assessments')
    .select('created_at, fallback_to_company, assessment_recommendations(rank, consultants(slug))')
    .gte('created_at', `${from}T00:00:00+08:00`)
    .lt('created_at', `${nextDay(to)}T00:00:00+08:00`);
  if (error) throw error;
  const byDay = new Map<string, { total: number; fallback: number; recs: Map<string, number> }>();
  for (const a of data as unknown as {
    created_at: string;
    fallback_to_company: boolean;
    assessment_recommendations: { rank: number; consultants: { slug: string } | null }[];
  }[]) {
    const day = taipeiDay(a.created_at);
    const d = byDay.get(day) ?? { total: 0, fallback: 0, recs: new Map() };
    d.total += 1;
    if (a.fallback_to_company) d.fallback += 1;
    for (const r of a.assessment_recommendations) {
      const slug = r.consultants?.slug ?? 'unknown';
      d.recs.set(slug, (d.recs.get(slug) ?? 0) + 1);
    }
    byDay.set(day, d);
  }
  const rows: Cell[][] = [];
  for (const [day, d] of [...byDay].sort(([a], [b]) => (a < b ? -1 : 1))) {
    rows.push([day, '全部', d.total, d.fallback]);
    for (const [slug, n] of [...d.recs].sort(([a], [b]) => (a < b ? -1 : 1))) rows.push([day, slug, n, '']);
  }
  return { header: ['日期', '推薦顧問', '作答數／被推薦次數', '改推薦公司 LINE'], rows };
}

async function aptitudeStats(db: SupabaseClient, from: string, to: string, threshold: number): Promise<Table> {
  const { data, error } = await db.from('aptitude_results').select('created_at, scores').gte('created_at', from).lte('created_at', to);
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const r of data as { created_at: string; scores: Record<string, number> }[]) {
    const top = Object.entries(r.scores).sort(([ka, a], [kb, b]) => b - a || (ka < kb ? -1 : 1))[0]?.[0] ?? 'unknown';
    counts.set(top, (counts.get(top) ?? 0) + 1);
  }
  const rows = [...counts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([dimension, count]) => ({ dimension, count }));
  return {
    header: ['最突出的特質維度', '人數'],
    rows: maskSmallCells(rows, ['count'], threshold).map((r) => [r.dimension, r.count as Cell]),
  };
}

async function b2bReport(db: SupabaseClient, from: string, to: string, threshold: number): Promise<Table> {
  const { data, error } = await db
    .schema('analytics')
    .from('daily_metrics')
    .select('metric, dim_key, dim_value, value')
    .gte('day', from)
    .lte('day', to)
    .in('dim_key', ['all', 'campaign']);
  if (error) throw error;
  const metrics = ['visits', 'assessment_start', 'assessment_complete', 'booking_click'] as const;
  const bySource = new Map<string, Record<string, number>>();
  for (const r of data) {
    const key = r.dim_key === 'all' ? '全站合計' : r.dim_value;
    const acc = bySource.get(key) ?? Object.fromEntries(metrics.map((m) => [m, 0]));
    if (r.metric in acc) acc[r.metric] += r.value;
    bySource.set(key, acc);
  }
  const rows: Record<string, string | number>[] = [...bySource]
    .sort(([a], [b]) => (a === '全站合計' ? -1 : b === '全站合計' ? 1 : a < b ? -1 : 1))
    .map(([source, m]) => ({ source, ...m }));
  const masked = maskSmallCells(rows, [...metrics], threshold);
  return {
    header: ['流量來源／廣告活動', '造訪數', '問卷開始', '問卷完成', '預約點擊'],
    rows: masked.map((r) => [r.source, ...metrics.map((m) => (r as Record<string, Cell>)[m])]),
  };
}

function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function taipeiDay(iso: string): string {
  return new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(0, 10);
}

function csvCell(v: Cell): string {
  const s = v === null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(t: Table): string {
  return [t.header, ...t.rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const TAB_PREFIX: Record<ExportKind, string> = {
  daily_metrics: 'metrics',
  assessment_stats: 'assessments',
  aptitude_stats: 'aptitude',
  b2b_report: 'b2b',
};

export function createExportsHandler({ db, sheets, now }: ExportsDeps) {
  return async (req: Request): Promise<Response> => {
    const staff = await staffFromRequest(db, req);
    if (staff === 'no_token' || staff === null) {
      return apiError(401, { code: 'unauthorized', message: '請先登入後台。' });
    }
    if (staff.role !== 'admin') return apiError(403, { code: 'forbidden', message: '只有管理者可以匯出資料。' });

    const body = (await readJson(req)) as { kind?: string; from?: string; to?: string; target?: string } | undefined;
    if (
      !body ||
      !EXPORT_KINDS.includes(body.kind as ExportKind) ||
      !DATE.test(body.from ?? '') ||
      !DATE.test(body.to ?? '') ||
      body.from! > body.to! ||
      (body.target !== 'csv' && body.target !== 'sheet')
    ) {
      return invalidRequest('請選擇匯出種類、起訖日期與匯出方式。');
    }
    const kind = body.kind as ExportKind;
    const { from, to } = body as { from: string; to: string };

    let table: Table;
    try {
      const threshold = await smallCellThreshold(db);
      table =
        kind === 'daily_metrics'
          ? await dailyMetrics(db, from, to)
          : kind === 'assessment_stats'
            ? await assessmentStats(db, from, to)
            : kind === 'aptitude_stats'
              ? await aptitudeStats(db, from, to, threshold)
              : await b2bReport(db, from, to, threshold);
    } catch {
      return storeUnavailable();
    }

    if (body.target === 'csv') {
      return new Response('﻿' + toCsv(table), {
        status: 200,
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="${kind}_${from}_${to}.csv"`,
          'cache-control': 'no-store',
        },
      });
    }

    if (!sheets) return apiError(503, { code: 'sheets_unavailable', message: '尚未設定匯出用的 Google 試算表。' });
    const tab = `${TAB_PREFIX[kind]}_${from.slice(0, 7)}`;
    try {
      const { sheetUrl } = await sheets.writeTab(tab, [table.header, ...table.rows]);
      return json({ sheetUrl, tab, exportedAt: now().toISOString() });
    } catch {
      return apiError(502, { code: 'sheets_failed', message: '寫入 Google 試算表失敗，請稍後再試或改用 CSV 下載。' });
    }
  };
}
