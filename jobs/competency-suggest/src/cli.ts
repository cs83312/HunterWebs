// Manual entry: suggests O*NET mappings / items for competency profiles. Off unless AI_ENABLED=true.
import Anthropic from '@anthropic-ai/sdk';
import { aiEnabled, DEFAULT_MODEL } from '../../shared/anthropic';
import { serverDb } from '../../shared/env';
import { runCompetencySuggest } from './run';

const env = process.env;
if (!aiEnabled(env)) {
  console.log(JSON.stringify({ created: 0, failed: [], note: 'AI_ENABLED is not true; skipped' }));
} else {
  const db = serverDb(env);
  const { data: profiles, error } = await db.from('competency_profiles').select('id, job_title, tw_code, onet_soc');
  if (error) throw error;
  const result = await runCompetencySuggest({
    enabled: true,
    anthropic: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }),
    model: env.AI_MODEL ?? DEFAULT_MODEL,
    profiles: profiles.map((p) => ({ id: p.id, jobTitle: p.job_title, twCode: p.tw_code, onetSoc: p.onet_soc })),
    db: {
      async insertSuggestion(s) {
        const { error: e } = await db.from('ai_suggestions').insert(s);
        if (e) throw e;
      },
    },
  });
  console.log(JSON.stringify(result));
}
