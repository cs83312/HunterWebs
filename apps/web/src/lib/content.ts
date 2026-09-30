// Build-time content (research R2, R4; FR-037, constitution IV). Reads Supabase with the public anon key;
// when the database cannot be reached, the build uses the last successful snapshot instead of failing,
// and with neither the build fails, so Cloudflare keeps serving the previous deployment.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadCatalog, photoUrl, type Catalog, type ConsultantRecord } from './catalog';

export interface QuestionContent {
  id: string;
  order: number;
  type: 'single' | 'multi' | 'likert5' | 'region' | 'specialty' | 'years';
  prompt: string;
  options: Record<string, unknown>;
  required: boolean;
  mapsTo: string | null;
}

export interface QuestionSetContent {
  id: string;
  version: number;
  dimensions: { code: string; name: string }[] | null;
  questions: QuestionContent[];
}

export interface ArticleContent {
  id: string;
  slug: string;
  title: string;
  category: 'tech' | 'finance' | 'management';
  backgroundMd: string;
  summaryMd: string;
  analysisMd: string;
  conclusionMd: string;
  aiAssisted: boolean;
  publishedAt: string;
  authorName: string;
  reviewerName: string;
  sources: { order: number; title: string; url: string }[];
}

export interface SiteContent {
  catalog: Catalog;
  paused: { slug: string; name: string }[];
  assessmentSet: QuestionSetContent | null;
  aptitudeSet: QuestionSetContent | null;
  articles: ArticleContent[];
  supabaseUrl: string;
  builtAt: string;
}

const SNAPSHOT = path.resolve(process.cwd(), 'node_modules/.cache/hunterwebs/content.json');

function env(name: string): string {
  const v = import.meta.env[name] ?? process.env[name];
  if (!v) throw new Error(`${name} is not set (see apps/web/.env.test.example)`);
  return v;
}

async function loadSet(db: SupabaseClient, kind: 'assessment' | 'aptitude'): Promise<QuestionSetContent | null> {
  const { data: set, error } = await db
    .from('question_sets')
    .select('id, version, dimensions, questions(id, "order", type, prompt, options, required, maps_to)')
    .eq('kind', kind)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error(`load ${kind} set: ${error.message}`);
  if (!set) return null;
  const s = set as unknown as {
    id: string;
    version: number;
    dimensions: { code: string; name: string }[] | null;
    questions: { id: string; order: number; type: QuestionContent['type']; prompt: string; options: Record<string, unknown>; required: boolean; maps_to: string | null }[];
  };
  return {
    id: s.id,
    version: s.version,
    dimensions: s.dimensions,
    questions: s.questions
      .map((q) => ({ id: q.id, order: q.order, type: q.type, prompt: q.prompt, options: q.options ?? {}, required: q.required, mapsTo: q.maps_to }))
      .sort((a, b) => a.order - b.order),
  };
}

async function fetchContent(): Promise<SiteContent> {
  const supabaseUrl = env('PUBLIC_SUPABASE_URL');
  const db = createClient(supabaseUrl, env('PUBLIC_SUPABASE_ANON_KEY'), { auth: { persistSession: false } });

  const [catalog, pausedRes, assessmentSet, aptitudeSet, articlesRes, peopleRes] = await Promise.all([
    loadCatalog(db),
    db.rpc('paused_consultants'),
    loadSet(db, 'assessment'),
    loadSet(db, 'aptitude'),
    db
      .from('articles')
      .select('id, slug, title, category, background_md, summary_md, analysis_md, conclusion_md, ai_assisted, published_at, article_sources("order", title, url)')
      .eq('status', 'published')
      .order('published_at', { ascending: false }),
    db.rpc('published_article_people'),
  ]);
  if (pausedRes.error) throw new Error(`paused_consultants: ${pausedRes.error.message}`);
  if (articlesRes.error) throw new Error(`articles: ${articlesRes.error.message}`);
  if (peopleRes.error) throw new Error(`published_article_people: ${peopleRes.error.message}`);

  const people = new Map(
    (peopleRes.data as { article_id: string; author_name: string; reviewer_name: string }[]).map((p) => [p.article_id, p]),
  );
  const articles = (articlesRes.data as unknown as {
    id: string;
    slug: string;
    title: string;
    category: ArticleContent['category'];
    background_md: string;
    summary_md: string;
    analysis_md: string;
    conclusion_md: string;
    ai_assisted: boolean;
    published_at: string;
    article_sources: { order: number; title: string; url: string }[];
  }[]).map(
    (a): ArticleContent => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category,
      backgroundMd: a.background_md,
      summaryMd: a.summary_md,
      analysisMd: a.analysis_md,
      conclusionMd: a.conclusion_md,
      aiAssisted: a.ai_assisted,
      publishedAt: a.published_at,
      authorName: people.get(a.id)?.author_name ?? 'HunterWebs 編輯部',
      reviewerName: people.get(a.id)?.reviewer_name ?? 'HunterWebs 編輯部',
      sources: [...a.article_sources].sort((x, y) => x.order - y.order),
    }),
  );

  return {
    catalog,
    paused: pausedRes.data as { slug: string; name: string }[],
    assessmentSet,
    aptitudeSet,
    articles,
    supabaseUrl,
    builtAt: new Date().toISOString(),
  };
}

let cached: Promise<SiteContent> | null = null;

export function getContent(): Promise<SiteContent> {
  cached ??= (async () => {
    try {
      const content = await fetchContent();
      await mkdir(path.dirname(SNAPSHOT), { recursive: true });
      await writeFile(SNAPSHOT, JSON.stringify(content));
      return content;
    } catch (e) {
      try {
        const snapshot = JSON.parse(await readFile(SNAPSHOT, 'utf8')) as SiteContent;
        console.warn(`[content] database unavailable (${(e as Error).message}); using snapshot from ${snapshot.builtAt}`);
        return snapshot;
      } catch {
        throw e;
      }
    }
  })();
  return cached;
}

export const company = (c: SiteContent) => ({ lineUrl: c.catalog.settings.companyLineUrl, lineId: c.catalog.settings.companyLineId });

export function consultantPhoto(c: SiteContent, consultant: ConsultantRecord): string | null {
  return photoUrl(c.supabaseUrl, consultant.photoPath);
}

export const CATEGORY_LABEL: Record<ArticleContent['category'], string> = { tech: '科技', finance: '金融', management: '管理層' };
