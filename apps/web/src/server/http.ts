// Shared response helpers for /api/* — contracts/http-api.md 共通規則. Request bodies are never logged.

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function apiError(status: number, error: ApiError): Response {
  return json({ error }, status);
}

export const rateLimited = () => apiError(429, { code: 'rate_limited', message: '操作太頻繁了，請稍候一分鐘再試。' });
export const storeUnavailable = () =>
  apiError(503, { code: 'store_unavailable', message: '系統暫時無法儲存，你的答案都還在，請稍後再試一次。' });
export const invalidRequest = (message = '送出的資料格式不正確，請重新整理頁面後再試。') =>
  apiError(422, { code: 'invalid_request', message });

export async function readJson(req: Request): Promise<unknown | undefined> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

/** Client IP as reported by Cloudflare; used only as a rate-limit key, never stored. */
export function clientIp(req: Request): string {
  return req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export function bearerToken(req: Request): string | null {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1] : null;
}
