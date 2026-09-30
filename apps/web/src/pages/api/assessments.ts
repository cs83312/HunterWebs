import type { APIRoute } from 'astro';
import { createAssessmentsHandler } from '../../server/assessments';
import { limiters, serverDb, supabaseUrl } from '../../server/runtime';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  createAssessmentsHandler({
    db: serverDb(),
    now: () => new Date(),
    rateLimiter: limiters.assessments,
    supabaseUrl: supabaseUrl(),
  })(request);
