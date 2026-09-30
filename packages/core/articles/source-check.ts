// Checks article source links before review — contracts/http-api.md submit, edge case "來源連結失效".
// HEAD first, GET when HEAD is not allowed; each URL has its own timeout; all URLs run in parallel.

export interface SourceCheck {
  url: string;
  ok: boolean;
}

async function request(url: string, method: 'HEAD' | 'GET', fetcher: typeof fetch, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, { method, redirect: 'follow', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkOne(url: string, fetcher: typeof fetch, timeoutMs: number): Promise<SourceCheck> {
  if (!url.startsWith('https://')) return { url, ok: false };
  try {
    let res = await request(url, 'HEAD', fetcher, timeoutMs);
    if (res.status === 405 || res.status === 501) res = await request(url, 'GET', fetcher, timeoutMs);
    return { url, ok: res.ok };
  } catch {
    return { url, ok: false };
  }
}

export function checkSources(urls: string[], fetcher: typeof fetch, timeoutMs = 5000): Promise<SourceCheck[]> {
  return Promise.all(urls.map((u) => checkOne(u, fetcher, timeoutMs)));
}
