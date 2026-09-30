// One VALID event per type in specs/001-headhunter-platform/contracts/events.md.
export const EVENT_TYPES = [
  'page_view',
  'filter_apply',
  'booking_click',
  'assessment_start',
  'assessment_complete',
  'aptitude_start',
  'aptitude_complete',
  'article_view',
  'article_read',
  'cta_click',
  'panic_kit',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface TestEvent {
  type: EventType;
  ts: string;
  path: string;
  props: Record<string, unknown>;
}

const PROPS: Record<EventType, { path: string; props: Record<string, unknown> }> = {
  page_view: { path: '/consultants/amy-lin', props: { pageKind: 'consultant', ref: 'amy-lin' } },
  filter_apply: { path: '/consultants', props: { regions: ['HSZ'], specialties: ['semi'], resultCount: 1 } },
  booking_click: { path: '/consultants/amy-lin', props: { consultant: 'amy-lin', from: 'profile' } },
  assessment_start: { path: '/assessment', props: { setVersion: 1 } },
  assessment_complete: { path: '/assessment', props: { setVersion: 1, recCount: 2, withContact: false } },
  aptitude_start: { path: '/aptitude', props: { setVersion: 1 } },
  aptitude_complete: { path: '/aptitude', props: { setVersion: 1 } },
  article_view: { path: '/insights/semi-2027', props: { article: 'semi-2027', category: 'tech' } },
  article_read: { path: '/insights/semi-2027', props: { article: 'semi-2027' } },
  cta_click: { path: '/insights/semi-2027', props: { article: 'semi-2027', target: 'assessment' } },
  panic_kit: { path: '/', props: { action: 'template-copy', slug: 'deadline-push', templateId: 'formal' } },
};

export function validEvent(type: EventType, overrides: Partial<TestEvent> = {}): TestEvent {
  const base = PROPS[type];
  return {
    type,
    ts: '2026-10-05T02:00:00.000Z',
    path: base.path,
    props: structuredClone(base.props),
    ...overrides,
  };
}
