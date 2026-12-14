// 顧問管理 (FR-034, FR-035): admins pause / resume consultants; the site rebuilds within 5 minutes.
// Card content itself comes from the consultant sheet (research R4), so only status is editable here.
import { useCallback, useEffect, useState } from 'preact/hooks';
import { browserDb, fmtDateTime, staffPost } from '../../lib/supabase-browser';
import { withBase } from '../../lib/base';

interface Row {
  id: string;
  slug: string;
  name: string;
  status: 'active' | 'paused';
  synced_at: string;
}

export default function Consultants() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await browserDb().from('consultants').select('id, slug, name, status, synced_at').order('sort_order');
    setRows((data ?? []) as Row[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (r: Row) => {
    const next = r.status === 'active' ? 'paused' : 'active';
    setBusy(r.id);
    const { error } = await browserDb().from('consultants').update({ status: next }).eq('id', r.id);
    if (error) {
      setStatus('儲存失敗，請稍後再試。');
      setBusy(null);
      return;
    }
    const res = await staffPost('/api/rebuild').catch(() => null);
    const queued = res?.ok ?? false;
    setStatus(
      `已將 ${r.name} 設為${next === 'active' ? '上線' : '暫停'}，網站會在 5 分鐘內更新。` +
        (queued ? '' : '（重新建置通知未送出，下次網站更新時會一併反映）'),
    );
    setBusy(null);
    await load();
  };

  if (!rows) return <p class="muted">載入中…</p>;

  return (
    <div class="form-grid">
      <h1>顧問管理</h1>
      <p class="muted small">暫停的顧問不會出現在目錄、篩選與推薦中；原本的分享連結會顯示「此顧問目前暫停服務」並導向公司官方 LINE。</p>
      <p role="status" aria-live="polite" class={status ? 'notice notice-ok' : ''}>
        {status}
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">顧問</th>
              <th scope="col">狀態</th>
              <th scope="col">最後同步</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const on = r.status === 'active';
              return (
                <tr key={r.id}>
                  <td>
                    <a href={withBase(`/consultants/${r.slug}`)} target="_blank" rel="noopener">
                      {r.name}
                    </a>
                  </td>
                  <td>
                    <button
                      type="button"
                      role="switch"
                      class="switch"
                      aria-checked={on ? 'true' : 'false'}
                      aria-label={`${r.name} ${on ? '上線中' : '已暫停'}`}
                      disabled={busy === r.id}
                      onClick={() => toggle(r)}
                    >
                      <span class="knob" aria-hidden="true" />
                      <span aria-hidden="true">{on ? '上線中' : '已暫停'}</span>
                    </button>
                  </td>
                  <td class="small muted">{fmtDateTime(r.synced_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
