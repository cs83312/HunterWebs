import type { APIRoute } from 'astro';
import { createEventsHandler } from '../../server/events';
import { limiters, serverDb } from '../../server/runtime';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  createEventsHandler({ db: serverDb(), now: () => new Date(), rateLimiter: limiters.events })(request);
