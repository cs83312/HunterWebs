// Prefixes a site-internal path with Astro's `base` (BASE_PATH env), so the site works both at the domain
// root (Cloudflare) and under a sub-path (GitHub Pages project site, e.g. /HunterWebs).
// /api/* calls are left alone on purpose: the API only exists on the Cloudflare deployment.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function withBase(path: string): string {
  if (!path.startsWith('/')) return path;
  if (path === '/') return BASE || '/';
  return `${BASE}${path}`;
}
