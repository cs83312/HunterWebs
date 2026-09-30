// T059 [US5] AI draft generation never publishes — FR-021, research.md R10, constitution I & V
import { describe, expect, it, vi } from 'vitest';
import { runAiDrafts, type DraftStore } from '../src/run';

const topics = [
  { title: '2027 半導體先進封裝人才趨勢', category: 'tech' as const, sourceUrls: ['https://www.example.com/a'] },
  { title: '銀行業數位轉型職缺觀察', category: 'finance' as const, sourceUrls: ['https://www.example.com/b'] },
];

const goodDraft = JSON.stringify({
  title: '草稿標題',
  background_md: '背景',
  summary_md: '重點',
  analysis_md: '分析',
  conclusion_md: '結論',
  sources: [{ title: '來源', url: 'https://www.example.com/a' }],
});

function anthropicReturning(text: string | Error) {
  return {
    messages: {
      create: vi.fn(async () => {
        if (text instanceof Error) throw text;
        return { content: [{ type: 'text', text }] };
      }),
    },
  };
}

function memoryStore(): DraftStore & { saved: Array<Record<string, unknown>> } {
  const saved: Array<Record<string, unknown>> = [];
  return {
    saved,
    insertDraft: vi.fn(async (article: Record<string, unknown>) => {
      saved.push(article);
      return { id: `id-${saved.length}` };
    }),
  };
}

describe('runAiDrafts', () => {
  it('enabled=false → no API call, nothing written', async () => {
    const anthropic = anthropicReturning(goodDraft);
    const db = memoryStore();
    const result = await runAiDrafts({ enabled: false, anthropic, db, topics });
    expect(anthropic.messages.create).not.toHaveBeenCalled();
    expect(db.saved).toEqual([]);
    expect(result).toMatchObject({ created: 0, failed: [] });
  });

  it('enabled=true → one draft per topic, ai_assisted, 4 sections, ≥ 1 source', async () => {
    const db = memoryStore();
    const result = await runAiDrafts({ enabled: true, anthropic: anthropicReturning(goodDraft), db, topics });
    expect(result.created).toBe(2);
    expect(db.saved).toHaveLength(2);
    for (const a of db.saved) {
      expect(a).toMatchObject({ status: 'draft', ai_assisted: true });
      for (const k of ['background_md', 'summary_md', 'analysis_md', 'conclusion_md']) {
        expect(String(a[k]).trim().length).toBeGreaterThan(0);
      }
      expect((a.sources as unknown[]).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('never writes status published, even if the model output says so', async () => {
    const db = memoryStore();
    const sneaky = JSON.stringify({ ...JSON.parse(goodDraft), status: 'published' });
    await runAiDrafts({ enabled: true, anthropic: anthropicReturning(sneaky), db, topics });
    for (const a of db.saved) expect(a.status).toBe('draft');
  });

  it('API error → no partial article, topic reported as failed', async () => {
    const db = memoryStore();
    const result = await runAiDrafts({
      enabled: true,
      anthropic: anthropicReturning(new Error('529 overloaded')),
      db,
      topics,
    });
    expect(db.saved).toEqual([]);
    expect(result.failed.map((f: { title: string }) => f.title)).toEqual(topics.map((t) => t.title));
  });

  it('incomplete model output (missing section) is not saved', async () => {
    const db = memoryStore();
    const partial = JSON.stringify({ ...JSON.parse(goodDraft), analysis_md: '' });
    const result = await runAiDrafts({ enabled: true, anthropic: anthropicReturning(partial), db, topics: [topics[0]] });
    expect(db.saved).toEqual([]);
    expect(result.failed).toHaveLength(1);
  });
});
