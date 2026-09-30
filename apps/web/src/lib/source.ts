// First-touch traffic source — research.md R7, US6-2. Only utm_* and the referrer's host are kept.

export interface Source {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrerHost: string | null;
}

const KEY = 'hw_source';

function hostOf(referrer: string): string | null {
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname || null;
  } catch {
    return null;
  }
}

const clip = (v: string | null) => (v ? v.slice(0, 100) : null);

/** Returns this session's first-touch source, recording it on the first call of the session. */
export function captureSource(url: URL, referrer: string, store: Storage): Source {
  try {
    const saved = store.getItem(KEY);
    if (saved) return JSON.parse(saved) as Source;
  } catch {
    // unreadable storage → treat as a new session
  }
  const refHost = hostOf(referrer);
  const source: Source = {
    utmSource: clip(url.searchParams.get('utm_source')),
    utmMedium: clip(url.searchParams.get('utm_medium')),
    utmCampaign: clip(url.searchParams.get('utm_campaign')),
    // Internal navigation is not a traffic source.
    referrerHost: refHost && refHost !== url.hostname ? refHost : null,
  };
  try {
    store.setItem(KEY, JSON.stringify(source));
  } catch {
    // storage full / blocked: still return the source for this page
  }
  return source;
}

export function hasAnySource(s: Source): boolean {
  return Boolean(s.utmSource || s.utmMedium || s.utmCampaign || s.referrerHost);
}
