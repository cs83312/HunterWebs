import type { APIRoute } from 'astro';
import { checkSources } from '@hunterwebs/core/articles/source-check';
import { createArticleSubmitHandler } from '../../../../server/articles-submit';
import { serverDb } from '../../../../server/runtime';

export const prerender = false;

export const POST: APIRoute = ({ request, params }) =>
  createArticleSubmitHandler({ db: serverDb(), checkSources: (urls) => checkSources(urls, fetch) })(request, {
    id: String(params.id),
  });
