// POST /api/rebuild (staff) — asks Cloudflare to rebuild the static site after a status or article change
// (FR-035). The hook URL stays server-side.
import type { APIRoute } from 'astro';
import { staffFromRequest } from '../../server/auth';
import { apiError, json } from '../../server/http';
import { buildHookUrl, serverDb } from '../../server/runtime';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const staff = await staffFromRequest(serverDb(), request);
  if (staff === 'no_token' || staff === null) return apiError(401, { code: 'unauthorized', message: '請先登入後台。' });
  if (staff.role !== 'admin' && !staff.canReviewArticles) {
    return apiError(403, { code: 'forbidden', message: '沒有權限重新發布網站。' });
  }
  const hook = buildHookUrl();
  if (!hook) return json({ queued: false, message: '尚未設定重新建置掛鉤（本機環境）。' }, 202);
  const res = await fetch(hook, { method: 'POST' });
  if (!res.ok) return apiError(502, { code: 'build_hook_failed', message: '通知網站重新建置失敗，請稍後再試。' });
  return json({ queued: true, message: '已通知網站重新建置，約 5 分鐘內生效。' }, 202);
};
