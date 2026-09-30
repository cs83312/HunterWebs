// Cloudflare Cron Worker for the scheduled jobs (research.md R3, R4). Deployed separately from the website
// so a failing sync never affects it. Schedules live in jobs/wrangler.jsonc.
import { serverDb, type Env } from '../shared/env';
import { runNightly } from '../nightly/src/run';
import { runSheetSyncFromEnv } from '../sheet-sync/src/google';

export const SHEET_SYNC_CRON = '*/2 * * * *';
export const NIGHTLY_CRON = '0 19 * * *'; // 03:00 Asia/Taipei

export default {
  async scheduled(controller: { cron: string }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    if (controller.cron === SHEET_SYNC_CRON) {
      ctx.waitUntil(runSheetSyncFromEnv(env).then((r) => console.log('sheet-sync', JSON.stringify(r))));
    } else if (controller.cron === NIGHTLY_CRON) {
      ctx.waitUntil(runNightly(serverDb(env)).then((r) => console.log('nightly', JSON.stringify(r))));
    }
  },
};
