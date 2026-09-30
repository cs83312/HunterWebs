import type { APIRoute } from 'astro';
import { createExportsHandler } from '../../server/exports';
import { exportSheets, serverDb } from '../../server/runtime';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  createExportsHandler({ db: serverDb(), sheets: exportSheets(), now: () => new Date() })(request);
