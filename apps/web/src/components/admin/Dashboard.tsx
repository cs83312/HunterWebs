// 儀表板 (US6, FR-026, US4-3): aggregate functions only — no raw events, no visitor ids (SC-008).
import { useEffect, useState } from 'preact/hooks';
import { addDays, browserDb, taipeiToday } from '../../lib/supabase-browser';

const PERIODS = [
  { days: 7, label: '最近 7 天' },
  { days: 30, label: '最近 30 天' },
  { days: 90, label: '最近 90 天' },
];

interface Data {
  totals: Record<string, number>;
  campaigns: { campaign: string; visits: number; assessment_start: number; assessment_complete: number; booking_click: number }[];
  paths: { path: string; views: number }[];
  consultants: { dim_value: string; value: number }[];
  referrers: { dim_value: string; value: number }[];
  articles: { dim_value: string; value: number }[];
  aptitude: { dimension: string; count: number | null }[];
}

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—');

function Table({ caption, head, rows, testid }: { caption: string; head: string[]; rows: { key: string; cells: (string | number)[]; attrs?: Record<string, string> }[]; testid?: string }) {
  return (
    <div class="table-wrap">
      <table>
        <caption class="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={head.length} class="muted">
                這段期間沒有資料
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.key} data-testid={testid} {...(r.attrs ?? {})}>
                {r.cells.map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const to = taipeiToday();
    const from = addDays(to, -(days - 1));
    const a = browserDb().schema('analytics');
    const range = { p_from: from, p_to: to };
    setError(null);
    Promise.all([
      a.rpc('dashboard_summary', range),
      a.rpc('campaign_summary', range),
      a.rpc('top_paths', { ...range, p_limit: 10 }),
      a.rpc('dimension_summary', { ...range, p_dim_key: 'consultant', p_metric: 'booking_click' }),
      a.rpc('dimension_summary', { ...range, p_dim_key: 'referrer', p_metric: 'visits' }),
      a.rpc('dimension_summary', { ...range, p_dim_key: 'article', p_metric: 'article_view' }),
      a.rpc('aptitude_distribution', range),
    ]).then(([summary, campaigns, paths, consultants, referrers, articles, aptitude]) => {
      const failed = [summary, campaigns, paths, consultants, referrers, articles, aptitude].find((r) => r.error);
      if (failed) {
        setError('儀表板資料暫時無法載入，請稍後再試。');
        return;
      }
      setData({
        totals: Object.fromEntries((summary.data as { metric: string; value: number }[]).map((r) => [r.metric, Number(r.value)])),
        campaigns: campaigns.data as Data['campaigns'],
        paths: paths.data as Data['paths'],
        consultants: consultants.data as Data['consultants'],
        referrers: referrers.data as Data['referrers'],
        articles: articles.data as Data['articles'],
        aptitude: aptitude.data as Data['aptitude'],
      });
    });
  }, [days]);

  const t = data?.totals ?? {};
  const visits = t.visits ?? 0;
  const starts = t.assessment_start ?? 0;
  const completes = t.assessment_complete ?? 0;

  return (
    <div class="form-grid">
      <h1>流量與成效儀表板</h1>
      <label class="field" style="max-width:240px">
        期間
        <select value={String(days)} onChange={(e) => setDays(Number((e.target as HTMLSelectElement).value))}>
          {PERIODS.map((p) => (
            <option value={String(p.days)} key={p.days}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <p class="small muted">數字每天凌晨 3 點彙總一次（前一天的資料）；只統計同意追蹤的訪客。</p>
      {error && <p class="notice notice-error">{error}</p>}
      {!data ? (
        <p class="muted">載入中…</p>
      ) : (
        <>
          <div class="metrics">
            <div class="metric" data-testid="metric-visits">
              <span class="muted small">造訪數</span>
              <span class="value">{visits}</span>
            </div>
            <div class="metric" data-testid="metric-assessment-start-rate">
              <span class="muted small">問卷開始率</span>
              <span class="value">{pct(starts, visits)}</span>
              <span class="small muted">{starts} 次開始</span>
            </div>
            <div class="metric" data-testid="metric-assessment-complete-rate">
              <span class="muted small">問卷完成率</span>
              <span class="value">{pct(completes, starts)}</span>
              <span class="small muted">{completes} 次完成</span>
            </div>
            <div class="metric" data-testid="metric-bookings">
              <span class="muted small">預約點擊</span>
              <span class="value">{t.booking_click ?? 0}</span>
            </div>
            <div class="metric">
              <span class="muted small">性向測驗完成</span>
              <span class="value">{t.aptitude_complete ?? 0}</span>
            </div>
            <div class="metric">
              <span class="muted small">文章瀏覽</span>
              <span class="value">{t.article_view ?? 0}</span>
            </div>
          </div>

          <h2>廣告活動成效</h2>
          <Table
            caption="廣告活動成效"
            head={['廣告活動', '造訪', '問卷開始', '問卷完成', '預約點擊']}
            testid="campaign-row"
            rows={data.campaigns.map((c) => ({
              key: c.campaign,
              attrs: { 'data-campaign': c.campaign },
              cells: [c.campaign, c.visits, c.assessment_start, c.assessment_complete, c.booking_click],
            }))}
          />

          <h2>其他流量來源</h2>
          <Table caption="流量來源" head={['來源網域', '造訪']} rows={data.referrers.map((r) => ({ key: r.dim_value, cells: [r.dim_value, r.value] }))} />

          <h2>各顧問預約點擊</h2>
          <Table caption="各顧問預約點擊" head={['顧問', '預約點擊']} rows={data.consultants.map((r) => ({ key: r.dim_value, cells: [r.dim_value, r.value] }))} />

          <h2>熱門頁面</h2>
          <Table caption="熱門頁面" head={['頁面', '瀏覽']} rows={data.paths.map((p) => ({ key: p.path, cells: [p.path, p.views] }))} />

          <h2>文章關注度</h2>
          <Table caption="文章關注度" head={['文章', '瀏覽']} rows={data.articles.map((r) => ({ key: r.dim_value, cells: [r.dim_value, r.value] }))} />

          <h2>性向測驗特質分布</h2>
          <p class="small muted">依每份結果最突出的特質統計；人數少於 5 的項目不顯示實際數字，避免回推個人。</p>
          <Table
            caption="性向測驗特質分布"
            head={['最突出的特質', '人數']}
            rows={data.aptitude.map((r) => ({ key: r.dimension, cells: [r.dimension, r.count === null ? '<5' : r.count] }))}
          />
        </>
      )}
    </div>
  );
}
