// POST /api/articles/:id/submit — contracts/http-api.md, FR-020, edge case "來源連結失效".
// Author or admin only; all four sections and at least one reachable https source are required.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SourceCheck } from '@hunterwebs/core/articles/source-check';
import { staffFromRequest } from './auth';
import { apiError, json, storeUnavailable } from './http';

export interface ArticleSubmitDeps {
  db: SupabaseClient;
  checkSources: (urls: string[]) => Promise<SourceCheck[]>;
  now?: () => Date;
}

const SECTIONS = {
  background_md: '背景',
  summary_md: '重點摘要',
  analysis_md: '分析',
  conclusion_md: '結論與對求職者的意涵',
} as const;

export function createArticleSubmitHandler({ db, checkSources, now = () => new Date() }: ArticleSubmitDeps) {
  return async (req: Request, params: { id: string }): Promise<Response> => {
    const staff = await staffFromRequest(db, req);
    if (staff === 'no_token' || staff === null) return apiError(401, { code: 'unauthorized', message: '請先登入後台。' });

    try {
      const { data: article, error } = await db
        .from('articles')
        .select('id, author_id, status, background_md, summary_md, analysis_md, conclusion_md, article_sources("order", url)')
        .eq('id', params.id)
        .maybeSingle();
      if (error) return storeUnavailable();
      if (!article) return apiError(404, { code: 'not_found', message: '找不到這篇文章。' });
      if (staff.role !== 'admin' && article.author_id !== staff.userId) {
        return apiError(403, { code: 'forbidden', message: '只有作者或管理者可以送審這篇文章。' });
      }
      if (article.status !== 'draft') {
        return apiError(409, { code: 'not_draft', message: '只有草稿可以送審。' });
      }

      const empty = (Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).filter(
        (k) => !String(article[k] ?? '').trim(),
      );
      if (empty.length > 0) {
        return apiError(422, {
          code: 'incomplete_article',
          message: `請補齊以下段落：${empty.map((k) => SECTIONS[k]).join('、')}。`,
          fields: Object.fromEntries(empty.map((k) => [k, `「${SECTIONS[k]}」不能空白`])),
        });
      }

      const sources = [...(article.article_sources as { order: number; url: string }[])].sort((a, b) => a.order - b.order);
      if (sources.length === 0) {
        return apiError(422, { code: 'no_sources', message: '每篇文章至少要列出 1 個資料來源。' });
      }

      const results = await checkSources(sources.map((s) => s.url));
      const checkedAt = now().toISOString();
      for (const s of sources) {
        const ok = results.find((r) => r.url === s.url)?.ok ?? false;
        await db
          .from('article_sources')
          .update({ check_ok: ok, last_checked_at: checkedAt })
          .eq('article_id', article.id)
          .eq('order', s.order);
      }
      const failed = sources.filter((s) => !results.find((r) => r.url === s.url)?.ok);
      if (failed.length > 0) {
        return apiError(422, {
          code: 'source_unreachable',
          message: '有來源連結無法開啟，請修正後再送審。',
          fields: Object.fromEntries(failed.map((s) => [`source_${s.order}`, s.url])),
        });
      }

      const { error: upErr } = await db.from('articles').update({ status: 'in_review' }).eq('id', article.id);
      if (upErr) return storeUnavailable();
      return json({ id: article.id, status: 'in_review' });
    } catch {
      return storeUnavailable();
    }
  };
}
