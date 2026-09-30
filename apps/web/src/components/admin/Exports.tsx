// 匯出 (FR-026, FR-027, FR-036): aggregates to CSV or the company Google Sheet. Never contact data.
import { useState } from 'preact/hooks';
import { addDays, staffPost, taipeiToday } from '../../lib/supabase-browser';

const KINDS = [
  { value: 'daily_metrics', label: '每日流量指標' },
  { value: 'assessment_stats', label: '問卷統計' },
  { value: 'aptitude_stats', label: '性向測驗統計' },
  { value: 'b2b_report', label: 'B2B 曝光與人才來源報告（小數據遮蔽）' },
];

export default function Exports() {
  const today = taipeiToday();
  const [kind, setKind] = useState('b2b_report');
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [target, setTarget] = useState<'csv' | 'sheet'>('csv');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; url?: string } | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await staffPost('/api/exports', { kind, from, to, target });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setResult({ ok: false, text: err?.error?.message ?? '匯出失敗，請稍後再試。' });
        return;
      }
      if (target === 'csv') {
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${kind}_${from}_${to}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        setResult({ ok: true, text: '已下載 CSV。' });
      } else {
        const body = (await res.json()) as { sheetUrl: string; tab: string };
        setResult({ ok: true, text: `已寫入試算表分頁「${body.tab}」。`, url: body.sheetUrl });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form class="form-grid" style="max-width:560px" onSubmit={submit}>
      <h1>匯出資料</h1>
      <p class="small muted">匯出內容只有彙總數字；B2B 報告中人數少於 5 的項目會顯示為「&lt;5」。聯絡資料永遠不會被匯出。</p>
      <label class="field">
        匯出種類
        <select value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value)}>
          {KINDS.map((k) => (
            <option value={k.value} key={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label class="field">
        起始日期
        <input type="date" value={from} max={to} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        結束日期
        <input type="date" value={to} min={from} onInput={(e) => setTo((e.target as HTMLInputElement).value)} />
      </label>
      <fieldset>
        <legend>匯出方式</legend>
        <label class="option">
          <input type="radio" name="target" checked={target === 'csv'} onChange={() => setTarget('csv')} />
          下載 CSV
        </label>
        <label class="option">
          <input type="radio" name="target" checked={target === 'sheet'} onChange={() => setTarget('sheet')} />
          寫入公司 Google 試算表
        </label>
      </fieldset>
      {result && (
        <p role="status" class={`notice ${result.ok ? 'notice-ok' : 'notice-error'}`}>
          {result.text}{' '}
          {result.url && (
            <a href={result.url} target="_blank" rel="noopener">
              開啟試算表
            </a>
          )}
        </p>
      )}
      <button type="submit" class="btn-primary" disabled={busy}>
        {busy ? '匯出中…' : '匯出'}
      </button>
    </form>
  );
}
