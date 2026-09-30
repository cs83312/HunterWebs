// Per-isolate fixed-window rate limiter keyed by a hash of the client IP (http-api.md 共通規則).
// Best-effort on the free Workers plan: each isolate keeps its own window, which is enough to stop floods.

export interface RateLimiter {
  check(key: string): Promise<boolean>;
}

async function hash(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function createRateLimiter(limit: number, windowMs = 60_000, now = () => Date.now()): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    async check(key: string) {
      const k = await hash(key);
      const t = now();
      const w = windows.get(k);
      if (!w || t - w.start >= windowMs) {
        if (windows.size > 10_000) windows.clear();
        windows.set(k, { start: t, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= limit;
    },
  };
}
