// T069 [US7] AI competency suggestions stay pending — FR-029, research.md R11
import { describe, expect, it, vi } from 'vitest';
import { runCompetencySuggest, type SuggestionStore } from '../src/run';

const profile = { id: 'f0000000-0000-0000-0000-000000000001', jobTitle: '半導體製程整合工程師', twCode: '2152' };

const modelOutput = JSON.stringify({
  suggestions: [
    { target: 'profile_mapping', payload: { profile_id: profile.id, onet_soc: '17-2072.00' } },
    { target: 'profile_item', payload: { profile_id: profile.id, kind: 'skill', name: '統計製程管制（SPC）', source: 'onet' } },
  ],
});

function anthropicReturning(text: string) {
  return { messages: { create: vi.fn(async () => ({ content: [{ type: 'text', text }] })) } };
}

function memoryStore(): SuggestionStore & {
  suggestions: Array<Record<string, unknown>>;
  profileItems: unknown[];
} {
  const suggestions: Array<Record<string, unknown>> = [];
  const profileItems: unknown[] = [];
  return {
    suggestions,
    profileItems,
    insertSuggestion: vi.fn(async (s: Record<string, unknown>) => {
      suggestions.push(s);
    }),
    insertProfileItem: vi.fn(async (i: unknown) => {
      profileItems.push(i);
    }),
  };
}

describe('runCompetencySuggest', () => {
  it('enabled=false → no API call', async () => {
    const anthropic = anthropicReturning(modelOutput);
    const db = memoryStore();
    await runCompetencySuggest({ enabled: false, anthropic, db, profiles: [profile], model: 'claude-sonnet-5' });
    expect(anthropic.messages.create).not.toHaveBeenCalled();
    expect(db.suggestions).toEqual([]);
  });

  it('every suggestion is stored as pending with the model name', async () => {
    const db = memoryStore();
    await runCompetencySuggest({
      enabled: true,
      anthropic: anthropicReturning(modelOutput),
      db,
      profiles: [profile],
      model: 'claude-sonnet-5',
    });
    expect(db.suggestions).toHaveLength(2);
    for (const s of db.suggestions) expect(s).toMatchObject({ status: 'pending', model: 'claude-sonnet-5' });
  });

  it('never writes profile_items directly', async () => {
    const db = memoryStore();
    await runCompetencySuggest({
      enabled: true,
      anthropic: anthropicReturning(modelOutput),
      db,
      profiles: [profile],
      model: 'claude-sonnet-5',
    });
    expect(db.insertProfileItem).not.toHaveBeenCalled();
    expect(db.profileItems).toEqual([]);
  });

  it('forces status pending even if the model output claims confirmed', async () => {
    const db = memoryStore();
    const sneaky = JSON.stringify({
      suggestions: [{ target: 'profile_item', status: 'confirmed', payload: { profile_id: profile.id, kind: 'skill', name: 'X' } }],
    });
    await runCompetencySuggest({ enabled: true, anthropic: anthropicReturning(sneaky), db, profiles: [profile], model: 'claude-sonnet-5' });
    expect(db.suggestions[0].status).toBe('pending');
  });
});
