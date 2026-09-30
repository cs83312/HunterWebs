// GitHub Actions / manual entry. Topics come from AI_DRAFT_TOPICS (JSON array of {title, category, sourceUrls}).
// Does nothing unless AI_ENABLED=true (the owner's written consent, constitution I).
import Anthropic from '@anthropic-ai/sdk';
import { aiEnabled, DEFAULT_MODEL } from '../../shared/anthropic';
import { serverDb } from '../../shared/env';
import { runAiDrafts, type DraftArticle, type Topic } from './run';

const env = process.env;
const enabled = aiEnabled(env);
const topics = JSON.parse(env.AI_DRAFT_TOPICS ?? '[]') as Topic[];

if (!enabled) {
  console.log(JSON.stringify({ created: 0, failed: [], note: 'AI_ENABLED is not true; skipped' }));
} else {
  const db = serverDb(env);
  const { data: admin } = await db.from('staff').select('user_id').eq('role', 'admin').order('user_id').limit(1).single();
  if (!admin) throw new Error('no admin staff account to own AI drafts');

  const result = await runAiDrafts({
    enabled,
    anthropic: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }),
    model: env.AI_MODEL ?? DEFAULT_MODEL,
    topics,
    db: {
      async insertDraft(a: DraftArticle) {
        const { sources, ...article } = a;
        const { data, error } = await db
          .from('articles')
          .insert({ ...article, author_id: admin.user_id })
          .select('id')
          .single();
        if (error) throw error;
        const { error: e2 } = await db
          .from('article_sources')
          .insert(sources.map((s, i) => ({ article_id: data.id, order: i + 1, title: s.title, url: s.url })));
        if (e2) {
          await db.from('articles').delete().eq('id', data.id);
          throw e2;
        }
        return { id: data.id as string };
      },
    },
  });
  console.log(JSON.stringify(result));
  if (result.failed.length > 0) process.exitCode = 1;
}
