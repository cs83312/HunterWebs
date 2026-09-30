// AI cross-matching suggestions for competency profiles — research.md R11, FR-029.
// Every suggestion is stored as pending; a person confirms it in the admin UI (the DB trigger then applies it).
import { DEFAULT_MODEL, parseJsonReply, type AnthropicLike } from '../../shared/anthropic';

export interface ProfileToSuggest {
  id: string;
  jobTitle: string;
  twCode: string | null;
  onetSoc?: string | null;
}

// A type alias (not an interface) so stores typed with Record<string, unknown> accept it.
export type SuggestionRow = {
  target: 'profile_mapping' | 'profile_item';
  payload: Record<string, unknown>;
  model: string;
  status: 'pending';
};

export interface SuggestionStore {
  insertSuggestion(s: SuggestionRow): Promise<void>;
  /** Present on the store but never called: items only come from confirmed suggestions. */
  insertProfileItem?(i: unknown): Promise<void>;
}

export interface CompetencySuggestDeps {
  enabled: boolean;
  anthropic: AnthropicLike;
  db: SuggestionStore;
  profiles: ProfileToSuggest[];
  model?: string;
}

const SYSTEM = [
  '你協助獵頭公司建立職能資料庫，比對台灣職業分類與美國 O*NET。',
  '只回傳一個 JSON 物件：{"suggestions":[{"target":"profile_mapping","payload":{"profile_id","onet_soc"?,"tw_code"?}},',
  '{"target":"profile_item","payload":{"profile_id","kind":"skill|trait|indicator","name","weight"(0–1),"source":"tw|onet"}}]}。',
  'O*NET SOC 代碼格式為 00-0000.00。不確定的建議不要列出。',
].join('\n');

const TARGETS = new Set(['profile_mapping', 'profile_item']);

export async function runCompetencySuggest({ enabled, anthropic, db, profiles, model = DEFAULT_MODEL }: CompetencySuggestDeps) {
  const failed: { profileId: string; reason: string }[] = [];
  let created = 0;
  if (!enabled) return { created, failed };

  for (const p of profiles) {
    try {
      const reply = await anthropic.messages.create({
        model,
        max_tokens: 2000,
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `職能定義 id：${p.id}\n職缺：${p.jobTitle}\n台灣職業分類代碼：${p.twCode ?? '未定'}\n目前 O*NET：${p.onetSoc ?? '未定'}`,
          },
        ],
      });
      const out = parseJsonReply(reply) as { suggestions?: unknown };
      for (const s of Array.isArray(out.suggestions) ? out.suggestions : []) {
        const item = s as { target?: unknown; payload?: unknown };
        if (typeof item.target !== 'string' || !TARGETS.has(item.target)) continue;
        if (!item.payload || typeof item.payload !== 'object') continue;
        // The profile id always comes from us, never from the model; status is always pending.
        await db.insertSuggestion({
          target: item.target as SuggestionRow['target'],
          payload: { ...(item.payload as Record<string, unknown>), profile_id: p.id },
          model,
          status: 'pending',
        });
        created += 1;
      }
    } catch (e) {
      failed.push({ profileId: p.id, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return { created, failed };
}
