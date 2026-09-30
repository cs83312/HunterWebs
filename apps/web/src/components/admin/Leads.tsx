// 我的推薦名單 (FR-014a, FR-014b, US2-8): consultants see only assessments that recommended them (RLS);
// admins see all and can delete contact details on request (the anonymous assessment stays).
import { useCallback, useEffect, useState } from 'preact/hooks';
import { browserDb, fmtDateTime } from '../../lib/supabase-browser';
import type { Me } from './AdminApp';

interface Lead {
  id: string;
  createdAt: string;
  positioning: string;
  directions: string[];
  fallback: boolean;
  recommendations: { rank: number; reasons: string[]; name: string }[];
}

interface Contact {
  id: string;
  assessment_id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  line_id: string | null;
  last_interaction_at: string;
}

export default function Leads({ me }: { me: Me }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [contacts, setContacts] = useState<Map<string, Contact>>(new Map());
  const [confirming, setConfirming] = useState<Contact | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = browserDb();
    const { data, error: e } = await db
      .from('assessments')
      .select('id, created_at, report, fallback_to_company, assessment_recommendations(rank, reasons, consultants(name))')
      .order('created_at', { ascending: false })
      .limit(200);
    if (e) {
      setError('名單暫時無法載入，請稍後再試。');
      return;
    }
    const rows = (data as unknown as {
      id: string;
      created_at: string;
      report: { positioning?: string; directions?: string[] } | null;
      fallback_to_company: boolean;
      assessment_recommendations: { rank: number; reasons: string[]; consultants: { name: string } | null }[];
    }[]).map(
      (a): Lead => ({
        id: a.id,
        createdAt: a.created_at,
        positioning: a.report?.positioning ?? '',
        directions: a.report?.directions ?? [],
        fallback: a.fallback_to_company,
        recommendations: a.assessment_recommendations
          .map((r) => ({ rank: r.rank, reasons: r.reasons, name: r.consultants?.name ?? '' }))
          .sort((x, y) => x.rank - y.rank),
      }),
    );
    setLeads(rows);
    if (rows.length > 0) {
      const { data: cs } = await db
        .schema('private')
        .from('contacts')
        .select('id, assessment_id, name, email, phone, line_id, last_interaction_at')
        .in(
          'assessment_id',
          rows.map((r) => r.id),
        );
      setContacts(new Map(((cs ?? []) as Contact[]).map((c) => [c.assessment_id, c])));
    } else setContacts(new Map());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const touch = async (c: Contact) => {
    const { error: e } = await browserDb()
      .schema('private')
      .from('contacts')
      .update({ last_interaction_at: new Date().toISOString() })
      .eq('id', c.id);
    setMessage(e ? '更新失敗，請稍後再試。' : '已記錄聯繫時間，資料保存期限從今天重新計算。');
    await load();
  };

  const remove = async () => {
    if (!confirming) return;
    const { error: e } = await browserDb().schema('private').from('contacts').delete().eq('id', confirming.id);
    setConfirming(null);
    setMessage(e ? '刪除失敗，請稍後再試。' : '已刪除聯絡資料；匿名的作答摘要會保留在統計中。');
    await load();
  };

  if (error) return <p class="notice notice-error">{error}</p>;
  if (!leads) return <p class="muted">載入中…</p>;

  return (
    <div class="form-grid">
      <h1>我的推薦名單</h1>
      <p class="muted small">
        {me.role === 'admin' ? '管理者可以看到所有作答。' : '只列出推薦你的作答。'}聯絡資料只有被推薦的顧問與管理者看得到；使用者要求刪除時，由管理者在這裡刪除。
      </p>
      {message && (
        <p class="notice notice-ok" role="status">
          {message}
        </p>
      )}
      {leads.length === 0 ? (
        <p class="card muted">目前還沒有推薦你的作答。</p>
      ) : (
        <ul style="list-style:none;padding:0;display:grid;gap:12px">
          {leads.map((l) => {
            const c = contacts.get(l.id);
            return (
              <li class="card" data-testid="lead-row" data-assessment-id={l.id} key={l.id}>
                <p class="small muted" style="margin:0">
                  {fmtDateTime(l.createdAt)}
                  {l.fallback && '・改推薦公司 LINE'}
                </p>
                <p style="margin:4px 0 8px">
                  <strong>{l.positioning}</strong>
                </p>
                {l.directions.length > 0 && <p class="small">建議方向：{l.directions.join('、')}</p>}
                {l.recommendations.map((r) => (
                  <p class="small" key={r.rank} style="margin:0">
                    第 {r.rank} 推薦 {r.name}：{r.reasons.join('、')}
                  </p>
                ))}
                {c ? (
                  <div data-testid="lead-contact" class="consent" style="margin-top:10px">
                    <p style="margin:0">
                      {[c.name, c.email, c.phone, c.line_id && `LINE ${c.line_id}`].filter(Boolean).join('・')}
                    </p>
                    <p class="small muted" style="margin:0 0 8px">最後互動：{fmtDateTime(c.last_interaction_at)}</p>
                    <div class="btn-row">
                      <button type="button" class="btn-secondary" onClick={() => touch(c)}>
                        記錄已聯繫
                      </button>
                      {me.role === 'admin' && (
                        <button type="button" class="btn-danger" onClick={() => setConfirming(c)}>
                          刪除聯絡資料
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p class="small muted" style="margin-top:8px">匿名作答（沒有留下聯絡資料）</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {confirming && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="del-title" class="card" style="position:fixed;inset:auto 12px 12px;z-index:60;max-width:480px;margin:0 auto">
          <h2 id="del-title">刪除這筆聯絡資料？</h2>
          <p>刪除後無法復原；匿名的作答與推薦紀錄會保留，並寫入一筆不含個資的稽核紀錄。</p>
          <div class="btn-row">
            <button type="button" class="btn-danger" onClick={remove}>
              確認刪除
            </button>
            <button type="button" class="btn-ghost" onClick={() => setConfirming(null)}>
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
