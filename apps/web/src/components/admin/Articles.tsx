// 文章 (US5, FR-020, FR-021, FR-032): authors write drafts with sources and submit them; reviewers publish
// or send back with a reason. Publishing rules are enforced by the database trigger; this UI mirrors them.
import { useCallback, useEffect, useState } from 'preact/hooks';
import { browserDb, fmtDateTime, staffPost } from '../../lib/supabase-browser';
import type { Me } from './AdminApp';

type Status = 'draft' | 'in_review' | 'published' | 'archived';
type Category = 'tech' | 'finance' | 'management';

interface ArticleRow {
  id: string;
  slug: string;
  title: string;
  category: Category;
  status: Status;
  author_id: string;
  ai_assisted: boolean;
  review_note: string | null;
  published_at: string | null;
}

interface Draft {
  id?: string;
  slug: string;
  title: string;
  category: Category;
  background_md: string;
  summary_md: string;
  analysis_md: string;
  conclusion_md: string;
  ai_assisted: boolean;
  status: Status;
  review_note: string | null;
  sources: { title: string; url: string; check_ok?: boolean }[];
}

const STATUS_LABEL: Record<Status, string> = { draft: '草稿', in_review: '待審核', published: '已發布', archived: '已下架' };
const CATEGORY_LABEL: Record<Category, string> = { tech: '科技', finance: '金融', management: '管理層' };
const SECTIONS = [
  ['background_md', '背景'],
  ['summary_md', '重點摘要'],
  ['analysis_md', '分析'],
  ['conclusion_md', '結論與對求職者的意涵'],
] as const;

const emptyDraft = (): Draft => ({
  slug: '',
  title: '',
  category: 'tech',
  background_md: '',
  summary_md: '',
  analysis_md: '',
  conclusion_md: '',
  ai_assisted: false,
  status: 'draft',
  review_note: null,
  sources: [{ title: '', url: '' }],
});

function Editor({ me, id, onDone }: { me: Me; id: string | null; onDone: (msg: string) => void }) {
  const [d, setD] = useState<Draft | null>(id ? null : emptyDraft());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    browserDb()
      .from('articles')
      .select('id, slug, title, category, background_md, summary_md, analysis_md, conclusion_md, ai_assisted, status, review_note, article_sources("order", title, url, check_ok)')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        if (!data) return setError('找不到這篇文章，或你沒有權限編輯。');
        const a = data as unknown as Draft & { article_sources: { order: number; title: string; url: string; check_ok: boolean }[] };
        setD({ ...a, sources: [...a.article_sources].sort((x, y) => x.order - y.order).map(({ title, url, check_ok }) => ({ title, url, check_ok })) });
      });
  }, [id]);

  if (error) return <p class="notice notice-error">{error}</p>;
  if (!d) return <p class="muted">載入中…</p>;
  const editable = d.status === 'draft' || d.status === 'in_review';

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });

  const save = async (): Promise<string | null> => {
    const db = browserDb();
    const row = {
      slug: d.slug.trim(),
      title: d.title.trim(),
      category: d.category,
      background_md: d.background_md,
      summary_md: d.summary_md,
      analysis_md: d.analysis_md,
      conclusion_md: d.conclusion_md,
      ai_assisted: d.ai_assisted,
    };
    if (!/^[a-z0-9-]{3,80}$/.test(row.slug)) {
      setError('網址代稱只能用小寫英文、數字和「-」，3–80 字元。');
      return null;
    }
    if (!row.title) {
      setError('請填寫標題。');
      return null;
    }
    let articleId = d.id ?? null;
    if (articleId) {
      const { error: e } = await db.from('articles').update(row).eq('id', articleId);
      if (e) return setError(`儲存失敗：${e.message}`), null;
    } else {
      const { data, error: e } = await db.from('articles').insert({ ...row, author_id: me.userId, status: 'draft' }).select('id').single();
      if (e || !data) return setError(`儲存失敗：${e?.message ?? ''}`), null;
      articleId = data.id as string;
    }
    await db.from('article_sources').delete().eq('article_id', articleId);
    const sources = d.sources.filter((s) => s.url.trim());
    if (sources.length > 0) {
      const { error: e } = await db.from('article_sources').insert(
        sources.map((s, i) => ({ article_id: articleId, order: i + 1, title: s.title.trim() || `來源 ${i + 1}`, url: s.url.trim() })),
      );
      if (e) return setError(`來源儲存失敗：${e.message}（網址必須以 https:// 開頭）`), null;
    }
    setD({ ...d, id: articleId });
    return articleId;
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const onSave = () =>
    run(async () => {
      if (await save()) onDone('已儲存草稿。');
    });

  const onSubmit = () =>
    run(async () => {
      const articleId = await save();
      if (!articleId) return;
      const res = await staffPost(`/api/articles/${articleId}/submit`);
      const body = await res.json().catch(() => null);
      if (res.ok) onDone('已送審，審核者會收到待審通知。');
      else {
        const fields = body?.error?.fields ? `：${Object.values(body.error.fields).join('、')}` : '';
        setError(`${body?.error?.message ?? '送審失敗，請稍後再試。'}${fields}`);
      }
    });

  return (
    <div class="form-grid">
      <h2>{d.id ? '編輯文章' : '新增文章'}</h2>
      {d.review_note && d.status === 'draft' && <p class="notice notice-warn">審核意見：{d.review_note}</p>}
      <label class="field">
        標題（60 字內）
        <input type="text" maxLength={60} value={d.title} disabled={!editable} onInput={(e) => set('title', (e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        網址代稱（例如 semi-talent-2027）
        <input type="text" value={d.slug} disabled={!editable || !!d.id} onInput={(e) => set('slug', (e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        分類
        <select value={d.category} disabled={!editable} onChange={(e) => set('category', (e.target as HTMLSelectElement).value as Category)}>
          {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {SECTIONS.map(([key, label]) => (
        <label class="field" key={key}>
          {label}
          <textarea value={d[key]} disabled={!editable} onInput={(e) => set(key, (e.target as HTMLTextAreaElement).value)} />
        </label>
      ))}
      <label class="option">
        <input type="checkbox" checked={d.ai_assisted} disabled={!editable} onChange={(e) => set('ai_assisted', (e.target as HTMLInputElement).checked)} />
        這篇文章由 AI 協助撰寫（發布時會標示，且作者不能自己審核）
      </label>
      <fieldset>
        <legend>資料來源（至少 1 個，必須是 https 網址）</legend>
        {d.sources.map((s, i) => (
          <div class="form-grid" style="margin-bottom:12px" key={i}>
            <label class="field">
              來源 {i + 1} 標題
              <input type="text" value={s.title} disabled={!editable} onInput={(e) => set('sources', d.sources.map((x, j) => (j === i ? { ...x, title: (e.target as HTMLInputElement).value } : x)))} />
            </label>
            <label class="field">
              來源 {i + 1} 網址
              <input type="url" value={s.url} disabled={!editable} onInput={(e) => set('sources', d.sources.map((x, j) => (j === i ? { ...x, url: (e.target as HTMLInputElement).value } : x)))} />
            </label>
            {s.check_ok === false && <p class="small" style="color:var(--danger)">上次檢查無法開啟這個連結</p>}
          </div>
        ))}
        {editable && (
          <button type="button" class="btn-ghost" onClick={() => set('sources', [...d.sources, { title: '', url: '' }])}>
            加一個來源
          </button>
        )}
      </fieldset>
      {error && (
        <p role="alert" class="notice notice-error">
          {error}
        </p>
      )}
      {editable && (
        <div class="btn-row">
          <button type="button" class="btn-secondary" disabled={busy} onClick={onSave}>
            儲存草稿
          </button>
          {d.status === 'draft' && (
            <button type="button" class="btn-primary" disabled={busy} onClick={onSubmit}>
              檢查來源並送審
            </button>
          )}
        </div>
      )}
      <a href="/admin/articles">← 回文章列表</a>
    </div>
  );
}

export default function Articles({ me }: { me: Me }) {
  const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const editing = params.get('id') ?? (params.get('new') ? '' : null);
  const [rows, setRows] = useState<ArticleRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<ArticleRow | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const { data } = await browserDb()
      .from('articles')
      .select('id, slug, title, category, status, author_id, ai_assisted, review_note, published_at')
      .order('status')
      .order('title');
    setRows((data ?? []) as ArticleRow[]);
  }, []);

  useEffect(() => {
    if (editing === null) void load();
  }, [load, editing]);

  if (editing !== null) {
    return <Editor me={me} id={editing || null} onDone={(msg) => { sessionStorage.setItem('hw_admin_msg', msg); location.assign('/admin/articles'); }} />;
  }

  const flash = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('hw_admin_msg') : null;
  if (flash && !message) {
    sessionStorage.removeItem('hw_admin_msg');
    setMessage(flash);
  }

  const publish = async (a: ArticleRow) => {
    const { error } = await browserDb().from('articles').update({ status: 'published', reviewer_id: me.userId, review_note: null }).eq('id', a.id);
    if (error) {
      setMessage(`無法發布：${error.message}`);
      return;
    }
    await staffPost('/api/rebuild').catch(() => null);
    setMessage(`已發布「${a.title}」，網站會在 5 分鐘內更新。`);
    await load();
  };

  const reject = async () => {
    if (!rejecting) return;
    const { error } = await browserDb().from('articles').update({ status: 'draft', review_note: note.trim() || '請依審核意見修改後重新送審。' }).eq('id', rejecting.id);
    setMessage(error ? `退回失敗：${error.message}` : `已退回「${rejecting.title}」。`);
    setRejecting(null);
    setNote('');
    await load();
  };

  const archive = async (a: ArticleRow) => {
    const { error } = await browserDb().from('articles').update({ status: 'archived' }).eq('id', a.id);
    if (!error) await staffPost('/api/rebuild').catch(() => null);
    setMessage(error ? `下架失敗：${error.message}` : `已下架「${a.title}」。`);
    await load();
  };

  if (!rows) return <p class="muted">載入中…</p>;
  const canReview = me.canReviewArticles;

  return (
    <div class="form-grid">
      <h1>文章</h1>
      <div class="btn-row">
        <a class="btn btn-primary" href="/admin/articles?new=1">
          寫一篇新文章
        </a>
      </div>
      {message && (
        <p role="status" class="notice notice-ok">
          {message}
        </p>
      )}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">標題</th>
              <th scope="col">分類</th>
              <th scope="col">狀態</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const mine = a.author_id === me.userId;
              const selfApproval = a.ai_assisted && mine;
              return (
                <tr key={a.id}>
                  <td>
                    {a.status === 'published' ? (
                      <a href={`/insights/${a.slug}`} target="_blank" rel="noopener">
                        {a.title}
                      </a>
                    ) : (
                      a.title
                    )}
                    {a.ai_assisted && <span class="tag">AI 協作</span>}
                  </td>
                  <td>{CATEGORY_LABEL[a.category]}</td>
                  <td>
                    {STATUS_LABEL[a.status]}
                    {a.published_at && <div class="small muted">{fmtDateTime(a.published_at)}</div>}
                  </td>
                  <td>
                    <div class="btn-row">
                      {(mine || me.role === 'admin') && (a.status === 'draft' || a.status === 'in_review') && (
                        <a class="btn btn-ghost" href={`/admin/articles?id=${a.id}`}>
                          編輯
                        </a>
                      )}
                      {canReview && a.status === 'in_review' && !selfApproval && (
                        <button type="button" class="btn-primary" onClick={() => publish(a)}>
                          核准發布
                        </button>
                      )}
                      {canReview && a.status === 'in_review' && (
                        <button type="button" class="btn-ghost" onClick={() => setRejecting(a)}>
                          退回
                        </button>
                      )}
                      {me.role === 'admin' && a.status === 'published' && (
                        <button type="button" class="btn-ghost" onClick={() => archive(a)}>
                          下架
                        </button>
                      )}
                    </div>
                    {selfApproval && a.status === 'in_review' && <p class="small muted">AI 協作文章需由作者以外的審核者核准</p>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} class="muted">
                  還沒有文章
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rejecting && (
        <div role="dialog" aria-modal="true" aria-labelledby="reject-title" class="card" style="position:fixed;inset:auto 12px 12px;z-index:60;max-width:520px;margin:0 auto">
          <h2 id="reject-title">退回「{rejecting.title}」</h2>
          <label class="field">
            退回原因
            <textarea value={note} maxLength={500} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />
          </label>
          <div class="btn-row">
            <button type="button" class="btn-primary" onClick={reject}>
              送出退回
            </button>
            <button type="button" class="btn-ghost" onClick={() => setRejecting(null)}>
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
