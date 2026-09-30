// Consent-gated first-party analytics — FR-025, research.md R7, constitution II.
// Nothing is stored or sent until the visitor accepts; events on one page go out as one sendBeacon batch.
import { captureSource, hasAnySource, type Source } from './source';

export type Consent = 'unset' | 'accepted' | 'declined';

export interface TrackEvent {
  type: string;
  props: Record<string, unknown>;
}

const CONSENT_KEY = 'hw_consent';
const VISITOR_KEY = 'hw_visitor';
const SESSION_KEY = 'hw_session';
const ENDPOINT = '/api/events';
const MAX_BATCH = 20;

interface Queued extends TrackEvent {
  ts: string;
  path: string;
}

let queue: Queued[] = [];
let flushScheduled = false;

function storage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function getConsent(): Consent {
  const v = storage('local')?.getItem(CONSENT_KEY);
  return v === 'accepted' || v === 'declined' ? v : 'unset';
}

export function setConsent(value: 'accepted' | 'declined'): void {
  const local = storage('local');
  local?.setItem(CONSENT_KEY, value);
  if (value === 'declined') {
    // Withdrawing consent forgets the visitor.
    local?.removeItem(VISITOR_KEY);
    storage('session')?.removeItem(SESSION_KEY);
    queue = [];
  }
  window.dispatchEvent(new CustomEvent('hw:consent', { detail: value }));
}

function getOrCreate(store: Storage | null, key: string): string | null {
  if (!store) return null;
  let id = store.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    store.setItem(key, id);
  }
  return id;
}

/** Random visitor id — only exists after consent. */
export function getVisitorId(): string | null {
  if (getConsent() !== 'accepted') return null;
  return getOrCreate(storage('local'), VISITOR_KEY);
}

function getSessionId(): string | null {
  if (getConsent() !== 'accepted') return null;
  return getOrCreate(storage('session'), SESSION_KEY);
}

export function track(event: TrackEvent): void {
  if (getConsent() !== 'accepted') return;
  queue.push({ ...event, ts: new Date().toISOString(), path: location.pathname });
  if (!flushScheduled) {
    flushScheduled = true;
    // One batch per page: flush when the page is hidden, or shortly after the first event.
    setTimeout(() => void flush(), 1000);
  }
}

/**
 * Sends queued events. `beacon` (default) is for page exit; `fetch` uses a keepalive request, for clicks
 * that open LINE in a new tab while this page stays open.
 */
export async function flush(transport: 'beacon' | 'fetch' = 'beacon'): Promise<void> {
  flushScheduled = false;
  if (queue.length === 0 || getConsent() !== 'accepted') {
    queue = [];
    return;
  }
  const visitorId = getVisitorId();
  const sessionId = getSessionId();
  const session = storage('session');
  const source: Source | null = session ? captureSource(new URL(location.href), document.referrer, session) : null;

  while (queue.length > 0) {
    const events = queue.splice(0, MAX_BATCH);
    const body = JSON.stringify({
      visitorId,
      sessionId,
      ...(source && hasAnySource(source) ? { source } : {}),
      events,
    });
    const sent =
      transport === 'beacon' &&
      typeof navigator.sendBeacon === 'function' &&
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
    if (!sent) {
      await fetch(ENDPOINT, { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(
        () => undefined,
      );
    }
  }
}

/** Wires page-lifecycle flushing; call once per page. */
export function initAnalytics(): void {
  addEventListener('pagehide', () => void flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}
