// Writes a known amount of anonymous traffic straight into analytics.events (US6 Independent Test).
import { randomUUID } from 'node:crypto';
import { serviceClient } from './db';

export interface TrafficSpec {
  visits: number;
  assessmentStarts: number;
  assessmentCompletes: number;
  bookings: number;
  /** utm_campaign to stamp on every event (first-touch attribution). */
  campaign?: string;
  /** Day in YYYY-MM-DD (Asia/Taipei business day); events get timestamps at noon that day. */
  day: string;
}

/**
 * Each visit = its own visitor_id + session_id with one page_view.
 * Starts/completes/bookings are attached to the first N visits, so
 * completes ⊆ starts ⊆ visits and every count is exactly as requested.
 */
export async function simulateTraffic(spec: TrafficSpec): Promise<void> {
  if (spec.assessmentCompletes > spec.assessmentStarts || spec.assessmentStarts > spec.visits || spec.bookings > spec.visits) {
    throw new Error('simulateTraffic: counts must satisfy completes ≤ starts ≤ visits and bookings ≤ visits');
  }
  const ts = `${spec.day}T04:00:00.000Z`; // 12:00 Asia/Taipei
  const utm = spec.campaign
    ? { utm_source: 'test', utm_medium: 'cpc', utm_campaign: spec.campaign }
    : { utm_source: null, utm_medium: null, utm_campaign: null };

  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < spec.visits; i++) {
    const visitor_id = randomUUID();
    const session_id = randomUUID();
    const common = { ts, visitor_id, session_id, referrer_host: null, ...utm };
    rows.push({ ...common, type: 'page_view', path: '/', props: { pageKind: 'home' } });
    if (i < spec.assessmentStarts) {
      rows.push({ ...common, type: 'assessment_start', path: '/assessment', props: { setVersion: 1 } });
    }
    if (i < spec.assessmentCompletes) {
      rows.push({
        ...common,
        type: 'assessment_complete',
        path: '/assessment',
        props: { setVersion: 1, recCount: 1, withContact: false },
      });
    }
    if (i < spec.bookings) {
      rows.push({
        ...common,
        type: 'booking_click',
        path: '/consultants/amy-lin',
        props: { consultant: 'amy-lin', from: 'profile' },
      });
    }
  }

  const db = serviceClient();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.schema('analytics').from('events').insert(rows.slice(i, i + 500));
    if (error) throw new Error(`simulateTraffic insert: ${error.message}`);
  }
}
