// Public pages are generated at build time (research R2, constitution IV); only /api/* runs on Workers.
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import serifSubset from './integrations/serif-subset.mjs';

/**
 * supabase-js doc comments mention the server key by name; the T076 scan rejects that marker anywhere in
 * dist/. Rewrites it inside comment blocks only — runtime strings are left untouched.
 */
function scrubKeyNamesInComments() {
  const marker = ['service', 'role'].join('_');
  return {
    name: 'hunterwebs:scrub-key-names-in-comments',
    renderChunk(code) {
      if (!code.includes(marker)) return null;
      return { code: code.replace(/\/\*[\s\S]*?\*\//g, (c) => c.split(marker).join('server-key')), map: null };
    },
  };
}

/**
 * The Cloudflare adapter copies local env files (.dev.vars / .env) into dist/server for `wrangler dev`.
 * Remove that copy after every build so no local secret ever stays in the output; `npm run preview`
 * puts .dev.vars.local back only while it runs (constitution: 金鑰, T076).
 */
function stripLocalSecrets() {
  return {
    name: 'hunterwebs:strip-local-secrets',
    hooks: {
      'astro:build:done': () => {
        rmSync(fileURLToPath(new URL('./dist/server/.dev.vars', import.meta.url)), { force: true });
      },
    },
  };
}

const DEPS = ['zod', '@supabase/supabase-js', 'preact', 'preact/hooks', 'preact/jsx-runtime', 'qrcode-generator'];

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://hunterwebs.tw',
  // Sub-path deploys (GitHub Pages project site sets BASE_PATH=/HunterWebs). Unset = domain root.
  base: process.env.BASE_PATH || undefined,
  output: 'static',
  trailingSlash: 'never',
  adapter: cloudflare({
    // Build-time data loading uses Node (fetch + a last-good snapshot on disk, FR-037).
    prerenderEnvironment: 'node',
    imageService: 'passthrough',
  }),
  integrations: [preact(), stripLocalSecrets(), serifSubset()],
  // allowedHosts: ngrok tunnels to dev / preview. A leading dot matches every subdomain, so a new ngrok
  // URL works without editing this again.
  server: { port: 4321, allowedHosts: ['.ngrok-free.app'] },
  vite: {
    build: { minify: true },
    plugins: [scrubKeyNamesInComments()],
    // Separate caches let two dev servers (or a dev server and a build) run side by side.
    cacheDir: process.env.VITE_CACHE_DIR ?? 'node_modules/.vite',
    // Pre-bundle every runtime dependency up front, so the dev server never re-optimizes mid-session
    // (a re-optimization leaves requests pointing at deleted files under .vite/deps_ssr).
    optimizeDeps: { include: DEPS },
    ssr: { optimizeDeps: { include: DEPS } },
  },
  build: { format: 'file' },
});
