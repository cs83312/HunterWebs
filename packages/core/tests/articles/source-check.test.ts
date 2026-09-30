// T056 [US5] Source link check before review — edge case "來源連結失效", SC-007
import { describe, expect, it, vi } from 'vitest';
import { checkSources } from '../../articles/source-check';

type Handler = (url: string, init?: RequestInit) => Promise<Response> | Response;

function fakeFetch(routes: Record<string, Handler>) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const h = routes[url];
    if (!h) return new Response(null, { status: 404 });
    return h(url, init);
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe('checkSources', () => {
  it('HEAD 200 → ok', async () => {
    const f = fakeFetch({ 'https://a.example/ok': () => new Response(null, { status: 200 }) });
    expect(await checkSources(['https://a.example/ok'], f)).toEqual([{ url: 'https://a.example/ok', ok: true }]);
    expect(f.mock.calls[0][1]?.method).toBe('HEAD');
  });

  it('HEAD 405 → retries with GET; GET 200 → ok', async () => {
    const f = fakeFetch({
      'https://a.example/no-head': (_u, init) => new Response(null, { status: init?.method === 'HEAD' ? 405 : 200 }),
    });
    expect(await checkSources(['https://a.example/no-head'], f)).toEqual([
      { url: 'https://a.example/no-head', ok: true },
    ]);
    expect(f.mock.calls.map((c) => c[1]?.method)).toEqual(['HEAD', 'GET']);
  });

  it('404 → not ok', async () => {
    const f = fakeFetch({});
    expect(await checkSources(['https://a.example/missing'], f)).toEqual([
      { url: 'https://a.example/missing', ok: false },
    ]);
  });

  it('slower than the timeout → not ok', async () => {
    const f = fakeFetch({
      'https://a.example/slow': (_u, init) =>
        new Promise<Response>((resolve, reject) => {
          const t = setTimeout(() => resolve(new Response(null, { status: 200 })), 200);
          init?.signal?.addEventListener('abort', () => {
            clearTimeout(t);
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    });
    expect(await checkSources(['https://a.example/slow'], f, 50)).toEqual([{ url: 'https://a.example/slow', ok: false }]);
  });

  it('http:// URLs fail without being fetched', async () => {
    const f = fakeFetch({});
    expect(await checkSources(['http://a.example/plain'], f)).toEqual([{ url: 'http://a.example/plain', ok: false }]);
    expect(f).not.toHaveBeenCalled();
  });

  it('checks URLs in parallel and keeps input order', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const slowOk: Handler = async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight--;
      return new Response(null, { status: 200 });
    };
    const urls = ['https://a.example/1', 'https://a.example/2', 'https://a.example/3'];
    const f = fakeFetch(Object.fromEntries(urls.map((u) => [u, slowOk])));
    const result = await checkSources(urls, f);
    expect(result.map((r) => r.url)).toEqual(urls);
    expect(maxInFlight).toBeGreaterThan(1);
  });
});
