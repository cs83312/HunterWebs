// T038 [US2] Local answer drafts — FR-016, edge case "中途離開"
import { beforeEach, describe, expect, it } from 'vitest';
import { createDraftStore } from '../../src/lib/draft';

beforeEach(() => window.localStorage.clear());

describe('createDraftStore', () => {
  it('save → load round-trips answers', () => {
    const store = createDraftStore('assessment', 1, window.localStorage);
    store.save({ q1: ['semi'], q2: 10 });
    expect(store.hasDraft()).toBe(true);
    expect(store.load()).toEqual({ q1: ['semi'], q2: 10 });
  });

  it('no draft → hasDraft false, load null', () => {
    const store = createDraftStore('assessment', 1, window.localStorage);
    expect(store.hasDraft()).toBe(false);
    expect(store.load()).toBeNull();
  });

  it('drafts of different setVersions and kinds are isolated', () => {
    createDraftStore('assessment', 1, window.localStorage).save({ q1: 'a' });
    expect(createDraftStore('assessment', 2, window.localStorage).hasDraft()).toBe(false);
    expect(createDraftStore('aptitude', 1, window.localStorage).hasDraft()).toBe(false);
  });

  it('loading with a newer version keeps only question ids that still exist', () => {
    createDraftStore('assessment', 1, window.localStorage).save({ q1: 'a', q2: 3, gone: 'x' });
    const v2 = createDraftStore('assessment', 2, window.localStorage);
    expect(v2.migrateFrom(1, ['q1', 'q2', 'q3'])).toEqual({ q1: 'a', q2: 3 });
  });

  it('clear() removes the draft (called after successful submit)', () => {
    const store = createDraftStore('assessment', 1, window.localStorage);
    store.save({ q1: 'a' });
    store.clear();
    expect(store.hasDraft()).toBe(false);
  });

  it('never stores contact fields in the draft', () => {
    const store = createDraftStore('assessment', 1, window.localStorage);
    store.save({ q1: 'a', contact: { email: 'a@b.com' } } as never);
    expect(JSON.stringify(window.localStorage)).not.toContain('a@b.com');
  });
});
