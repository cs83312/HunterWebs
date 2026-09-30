// AI-assisted article drafts — research.md R10, FR-021. Drafts are always status=draft, ai_assisted=true;
// a person reviews and publishes them. Off unless AI_ENABLED=true (constitution I).
import { DEFAULT_MODEL, parseJsonReply, type AnthropicLike } from '../../shared/anthropic';

export interface Topic {
  title: string;
  category: 'tech' | 'finance' | 'management';
  sourceUrls: string[];
}

// A type alias (not an interface) so stores typed with Record<string, unknown> accept it.
export type DraftArticle = {
  slug: string;
  title: string;
  category: Topic['category'];
  background_md: string;
  summary_md: string;
  analysis_md: string;
  conclusion_md: string;
  status: 'draft';
  ai_assisted: true;
  sources: { title: string; url: string }[];
};

export interface DraftStore {
  insertDraft(article: DraftArticle): Promise<{ id: string }>;
}

export interface AiDraftsDeps {
  enabled: boolean;
  anthropic: AnthropicLike;
  db: DraftStore;
  topics: Topic[];
  model?: string;
  now?: () => Date;
}

const SECTIONS = ['background_md', 'summary_md', 'analysis_md', 'conclusion_md'] as const;

const SYSTEM = [
  '你是獵頭顧問公司的產業研究編輯，用繁體中文撰寫給求職者看的產業導讀。',
  '只根據使用者提供的來源撰寫，不要編造數據；每個重點都要能對應到來源。',
  '只回傳一個 JSON 物件，欄位：title、background_md（背景）、summary_md（重點摘要）、analysis_md（分析）、',
  'conclusion_md（結論與對求職者的意涵）、sources（[{title,url}]，只能使用提供的網址）。',
].join('\n');

function slugFor(title: string, now: Date, index: number): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
  return `${ascii || 'ai-draft'}-${now.toISOString().slice(0, 10)}-${index + 1}`;
}

function toDraft(raw: unknown, topic: Topic, slug: string): DraftArticle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (k: string) => (typeof r[k] === 'string' ? (r[k] as string).trim() : '');
  if (SECTIONS.some((k) => !text(k))) return null;
  // Sources are the https URLs the editor supplied — never URLs invented by the model; the model only names them.
  const titles = new Map<string, string>();
  for (const s of Array.isArray(r.sources) ? r.sources : []) {
    const src = s as { title?: unknown; url?: unknown };
    if (typeof src.url === 'string' && typeof src.title === 'string' && src.title.trim()) titles.set(src.url, src.title.trim());
  }
  const sources = topic.sourceUrls
    .filter((u) => u.startsWith('https://'))
    .map((url, i) => ({ title: (titles.get(url) ?? `來源 ${i + 1}`).slice(0, 200), url }));
  if (sources.length === 0) return null;
  return {
    slug,
    title: (text('title') || topic.title).slice(0, 60),
    category: topic.category,
    background_md: text('background_md'),
    summary_md: text('summary_md'),
    analysis_md: text('analysis_md'),
    conclusion_md: text('conclusion_md'),
    // Fixed regardless of model output (FR-021).
    status: 'draft',
    ai_assisted: true,
    sources,
  };
}

export async function runAiDrafts({ enabled, anthropic, db, topics, model = DEFAULT_MODEL, now = () => new Date() }: AiDraftsDeps) {
  const failed: { title: string; reason: string }[] = [];
  let created = 0;
  if (!enabled) return { created, failed };

  for (const [i, topic] of topics.entries()) {
    try {
      const reply = await anthropic.messages.create({
        model,
        max_tokens: 4000,
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `主題：${topic.title}\n分類：${topic.category}\n來源：\n${topic.sourceUrls.map((u) => `- ${u}`).join('\n')}`,
          },
        ],
      });
      const draft = toDraft(parseJsonReply(reply), topic, slugFor(topic.title, now(), i));
      if (!draft) {
        failed.push({ title: topic.title, reason: '模型輸出缺少段落或來源' });
        continue;
      }
      await db.insertDraft(draft);
      created += 1;
    } catch (e) {
      failed.push({ title: topic.title, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return { created, failed };
}
