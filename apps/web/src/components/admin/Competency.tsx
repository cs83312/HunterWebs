// 職能資料庫 (US7, FR-028..031): search profiles, see TW / O*NET mappings and sourced items,
// and review pending AI suggestions (admins confirm or reject; the DB trigger applies confirmed ones).
import { useCallback, useEffect, useState } from 'preact/hooks';
import { browserDb } from '../../lib/supabase-browser';
import type { Me } from './AdminApp';

interface Profile {
  id: string;
  job_title: string;
  tw_code: string | null;
  onet_soc: string | null;
  status: 'draft' | 'confirmed';
  occupations_tw: { name: string } | null;
  onet_occupations: { title: string; title_zh: string | null } | null;
  specialties: { name: string } | null;
}

interface Item {
  id: string;
  kind: 'skill' | 'trait' | 'indicator';
  name: string;
  weight: number;
  source: 'tw' | 'onet' | 'case';
  source_ref: string | null;
}

interface Suggestion {
  id: string;
  target: 'profile_mapping' | 'profile_item';
  payload: Record<string, unknown>;
  model: string;
  status: string;
}

interface Case {
  id: string;
  industry: string;
  job_title: string;
  level: string;
  year: number;
}

const SOURCE_LABEL = { tw: '台灣職業分類', onet: 'O*NET', case: '成功案例' } as const;
const KIND_LABEL = { skill: '技能', trait: '特質', indicator: '評估指標' } as const;

function params() {
  const p = new URLSearchParams(location.search);
  return { id: p.get('id'), view: p.get('view') };
}

export default function Competency({ me }: { me: Me }) {
  const isAdmin = me.role === 'admin';
  const [{ id, view }] = useState(params);
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [cases, setCases] = useState<Map<string, Case>>(new Map());
  const [pending, setPending] = useState<Suggestion[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');

  const load = useCallback(async () => {
    const db = browserDb();
    const { data } = await db
      .from('competency_profiles')
      .select('id, job_title, tw_code, onet_soc, status, occupations_tw(name), onet_occupations(title, title_zh), specialties(name)')
      .order('job_title');
    setProfiles((data ?? []) as unknown as Profile[]);
    const { data: sug } = await db.from('ai_suggestions').select('id, target, payload, model, status').eq('status', 'pending');
    setPending((sug ?? []) as Suggestion[]);
    if (id) {
      const { data: its } = await db.from('profile_items').select('id, kind, name, weight, source, source_ref').eq('profile_id', id).order('kind').order('name');
      setItems((its ?? []) as Item[]);
      const { data: cs } = await db.from('placement_cases').select('id, industry, job_title, level, year');
      setCases(new Map(((cs ?? []) as Case[]).map((c) => [c.id, c])));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (s: Suggestion, status: 'confirmed' | 'rejected') => {
    const { error } = await browserDb()
      .from('ai_suggestions')
      .update({ status, decided_by: me.userId, decided_at: new Date().toISOString() })
      .eq('id', s.id);
    setMessage(error ? `處理失敗：${error.message}` : status === 'confirmed' ? '已確認，建議內容已加入職能定義。' : '已拒絕這筆建議。');
    await load();
  };

  const create = async (e: Event) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const { error } = await browserDb().from('competency_profiles').insert({ job_title: newTitle.trim(), status: 'draft' });
    setMessage(error ? `新增失敗：${error.message}` : '已新增職能定義草稿。');
    setNewTitle('');
    await load();
  };

  if (!profiles) return <p class="muted">載入中…</p>;

  const q = query.trim();
  const matches = profiles.filter((p) => !q || p.job_title.includes(q) || (p.tw_code ?? '').includes(q) || (p.onet_soc ?? '').includes(q));
  const profile = id ? profiles.find((p) => p.id === id) : null;

  return (
    <div class="form-grid">
      <h1>職能資料庫</h1>
      <div role="group" aria-label="職能資料庫檢視" class="btn-row">
        <a class="btn btn-ghost" href="/admin/competency">
          全部職能定義
        </a>
        <a class="btn btn-ghost" href="/admin/competency?view=pending">
          待確認（{pending.length}）
        </a>
      </div>
      <label class="field" style="max-width:420px">
        搜尋職缺
        <input type="search" aria-label="搜尋職缺" placeholder="例如：半導體製程整合工程師" value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
      </label>
      {q && (
        <ul class="article-list">
          {matches.map((p) => (
            <li class="card" key={p.id}>
              <a class="title" href={`/admin/competency?id=${p.id}`}>
                {p.job_title}
              </a>
            </li>
          ))}
          {matches.length === 0 && <li class="muted">找不到符合的職缺</li>}
        </ul>
      )}
      {message && (
        <p role="status" class="notice notice-ok">
          {message}
        </p>
      )}

      {profile ? (
        <article class="card">
          <h2>{profile.job_title}</h2>
          <p class="small muted">{profile.status === 'confirmed' ? '已確認（會被評估與測驗引用）' : '草稿（尚未被引用）'}</p>
          <dl style="display:grid;gap:6px">
            <div>
              <dt class="small muted">台灣職業分類</dt>
              <dd style="margin:0">
                {profile.tw_code ?? '未對應'} {profile.occupations_tw?.name}
              </dd>
            </div>
            <div>
              <dt class="small muted">O*NET 職業</dt>
              <dd style="margin:0">
                {profile.onet_soc ?? '未對應'} {profile.onet_occupations?.title_zh ?? profile.onet_occupations?.title}
              </dd>
            </div>
            {profile.specialties && (
              <div>
                <dt class="small muted">專業領域</dt>
                <dd style="margin:0">{profile.specialties.name}</dd>
              </div>
            )}
          </dl>
          <h3>技能、特質與評估指標</h3>
          <ul style="list-style:none;padding:0;display:grid;gap:8px">
            {items.map((it) => {
              const c = it.source === 'case' && it.source_ref ? cases.get(it.source_ref) : null;
              return (
                <li data-testid="profile-item" key={it.id} class="consent">
                  <span class="tag">{KIND_LABEL[it.kind]}</span>
                  <strong>{it.name}</strong> <span class="small muted">權重 {it.weight}</span>
                  <div class="small">
                    來源：<span>{SOURCE_LABEL[it.source]}</span>
                    {c ? `（${c.year} 年・${c.industry}・${c.job_title}・${c.level}，已去識別化）` : it.source_ref ? `（${it.source_ref}）` : ''}
                  </div>
                </li>
              );
            })}
            {items.length === 0 && <li class="muted">尚未建立項目</li>}
          </ul>
          <p class="small muted">資料來源：中華民國職業標準分類（政府資料開放授權）、O*NET（CC BY 4.0）與公司去識別化的成功案例。</p>
        </article>
      ) : view === 'pending' ? (
        <section>
          <h2>待確認的 AI 建議</h2>
          <p class="small muted">AI 建議在人工確認之前，不會被評估問卷與測驗引用。</p>
          <ul style="list-style:none;padding:0;display:grid;gap:10px">
            {pending.map((s) => {
              const p = profiles.find((x) => x.id === s.payload.profile_id);
              return (
                <li class="card" key={s.id}>
                  <p class="small muted" style="margin:0">
                    {p?.job_title ?? '（未知職能定義）'}・{s.target === 'profile_item' ? '新增項目' : '職業對應'}・模型 {s.model}
                  </p>
                  <p style="margin:4px 0 8px">
                    <strong>
                      {s.target === 'profile_item'
                        ? String(s.payload.name ?? '')
                        : `O*NET ${String(s.payload.onet_soc ?? '—')}／台灣分類 ${String(s.payload.tw_code ?? '—')}`}
                    </strong>
                  </p>
                  {isAdmin && (
                    <div class="btn-row">
                      <button type="button" class="btn-primary" onClick={() => decide(s, 'confirmed')}>
                        確認
                      </button>
                      <button type="button" class="btn-ghost" onClick={() => decide(s, 'rejected')}>
                        拒絕
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
            {pending.length === 0 && <li class="muted">目前沒有待確認的建議</li>}
          </ul>
        </section>
      ) : q ? null : (
        <section>
          <h2>所有職能定義</h2>
          <ul class="article-list">
            {profiles.map((p) => (
              <li class="card" key={p.id}>
                <a class="title" href={`/admin/competency?id=${p.id}`}>
                  {p.job_title}
                </a>
                <p class="small muted" style="margin:0">
                  {p.tw_code ?? '—'}・{p.onet_soc ?? '—'}・{p.status === 'confirmed' ? '已確認' : '草稿'}
                </p>
              </li>
            ))}
          </ul>
          {isAdmin && (
            <form class="card form-grid" style="margin-top:16px" onSubmit={create}>
              <label class="field">
                新職能定義的職缺名稱
                <input type="text" value={newTitle} maxLength={80} onInput={(e) => setNewTitle((e.target as HTMLInputElement).value)} />
              </label>
              <button type="submit" class="btn-secondary">
                新增職能定義
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
