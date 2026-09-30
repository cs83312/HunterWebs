// Local answer drafts — FR-016, research.md R8. Stored only on this device; contact data is never saved.

export type Answers = Record<string, unknown>;

const NEVER_STORED = new Set(['contact', 'name', 'email', 'phone', 'lineId']);

const keyOf = (kind: string, version: number) => `hw_draft:${kind}:v${version}`;

function readJson(storage: Storage, key: string): Answers | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { answers?: Answers };
    return parsed.answers ?? null;
  } catch {
    return null;
  }
}

export function createDraftStore(kind: 'assessment' | 'aptitude', setVersion: number, storage: Storage) {
  const key = keyOf(kind, setVersion);
  return {
    save(answers: Answers): void {
      const clean = Object.fromEntries(Object.entries(answers).filter(([k]) => !NEVER_STORED.has(k)));
      try {
        storage.setItem(key, JSON.stringify({ answers: clean, savedAt: Date.now() }));
      } catch {
        // storage full or blocked: drafts are best-effort
      }
    },
    load(): Answers | null {
      return readJson(storage, key);
    },
    hasDraft(): boolean {
      const a = readJson(storage, key);
      return a !== null && Object.keys(a).length > 0;
    },
    clear(): void {
      storage.removeItem(key);
    },
    /** Loads a draft saved under an older version, keeping only questions that still exist. */
    migrateFrom(oldVersion: number, currentQuestionIds: string[]): Answers | null {
      const old = readJson(storage, keyOf(kind, oldVersion));
      if (!old) return null;
      const keep = new Set(currentQuestionIds);
      const migrated = Object.fromEntries(Object.entries(old).filter(([k]) => keep.has(k)));
      storage.removeItem(keyOf(kind, oldVersion));
      return migrated;
    },
  };
}
