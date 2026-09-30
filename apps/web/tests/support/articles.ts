// Article fixtures for contract / e2e tests (written with the service client).
import { serviceClient } from './db';

export const STAFF_IDS = {
  admin: 'a0000000-0000-0000-0000-000000000001',
  amy: 'a0000000-0000-0000-0000-000000000002',
  ben: 'a0000000-0000-0000-0000-000000000003',
} as const;

export interface ArticleSeed {
  slug: string;
  title?: string;
  category?: 'tech' | 'finance' | 'management';
  author?: keyof typeof STAFF_IDS;
  reviewer?: keyof typeof STAFF_IDS | null;
  aiAssisted?: boolean;
  status?: 'draft' | 'in_review' | 'published' | 'archived';
  publishedAt?: string | null;
  sections?: Partial<Record<'background_md' | 'summary_md' | 'analysis_md' | 'conclusion_md', string>>;
  sources?: string[];
}

/** Inserts one article (+ sources) and returns its id. */
export async function insertArticle(a: ArticleSeed): Promise<string> {
  const db = serviceClient();
  const status = a.status ?? 'draft';
  const { data, error } = await db
    .from('articles')
    .insert({
      slug: a.slug,
      title: a.title ?? `測試文章 ${a.slug}`,
      category: a.category ?? 'tech',
      background_md: '背景段落',
      summary_md: '重點摘要段落',
      analysis_md: '分析段落',
      conclusion_md: '結論與對求職者的意涵',
      ...a.sections,
      author_id: STAFF_IDS[a.author ?? 'amy'],
      reviewer_id: a.reviewer ? STAFF_IDS[a.reviewer] : null,
      ai_assisted: a.aiAssisted ?? false,
      status,
      published_at: a.publishedAt ?? (status === 'published' ? new Date().toISOString() : null),
    })
    .select('id')
    .single();
  if (error) throw new Error(`insertArticle ${a.slug}: ${error.message}`);
  const sources = a.sources ?? ['https://www.example.com/source-1'];
  if (sources.length) {
    const { error: e2 } = await db.from('article_sources').insert(
      sources.map((url, i) => ({ article_id: data.id, order: i + 1, title: `來源 ${i + 1}`, url, check_ok: true })),
    );
    if (e2) throw new Error(`insertArticle sources: ${e2.message}`);
  }
  return data.id;
}
