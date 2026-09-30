import type { APIRoute } from 'astro';
import { createAptitudeHandler } from '../../server/aptitude';
import { limiters, serverDb } from '../../server/runtime';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  createAptitudeHandler({ db: serverDb(), now: () => new Date(), rateLimiter: limiters.aptitude })(request);
