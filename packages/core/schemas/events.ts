// Anonymous event whitelist — contracts/events.md. Anything not listed here is dropped (constitution II).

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

export interface AnalyticsEvent {
  type: EventType;
  ts: string;
  path: string;
  props: Record<string, unknown>;
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

const CODE_RE = /^[a-z0-9._-]{1,40}$/;
const REGION_RE = /^[A-Z]{3}$/;

type Check = (v: unknown) => boolean;

const code: Check = (v) => typeof v === 'string' && CODE_RE.test(v);
const region: Check = (v) => typeof v === 'string' && REGION_RE.test(v);
const oneOf =
  (...values: string[]): Check =>
  (v) =>
    typeof v === 'string' && values.includes(v);
const int =
  (min = 0, max = Number.MAX_SAFE_INTEGER): Check =>
  (v) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const bool: Check = (v) => typeof v === 'boolean';
const listOf =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.length <= 40 && v.every(item);

interface PropSpec {
  required: Record<string, Check>;
  optional?: Record<string, Check>;
}

const SPECS: Record<EventType, PropSpec> = {
  page_view: {
    required: {
      pageKind: oneOf('home', 'directory', 'consultant', 'assessment', 'aptitude', 'article', 'article_list', 'other'),
    },
    optional: { ref: code },
  },
  filter_apply: { required: { regions: listOf(region), specialties: listOf(code), resultCount: int() } },
  booking_click: {
    required: {
      consultant: code,
      from: oneOf('card', 'profile', 'report', 'aptitude', 'article', 'empty_filter', 'panic_kit'),
    },
  },
  assessment_start: { required: { setVersion: int() } },
  assessment_complete: { required: { setVersion: int(), recCount: int(0, 3), withContact: bool } },
  aptitude_start: { required: { setVersion: int() } },
  aptitude_complete: { required: { setVersion: int() } },
  article_view: { required: { article: code, category: oneOf('tech', 'finance', 'management') } },
  article_read: { required: { article: code } },
  cta_click: { required: { article: code, target: oneOf('assessment', 'directory') } },
  panic_kit: {
    required: { action: oneOf('open', 'situation-select', 'template-copy', 'close') },
    optional: { slug: code, templateId: code },
  },
};

export function isEventType(t: unknown): t is EventType {
  return typeof t === 'string' && (EVENT_TYPES as readonly string[]).includes(t);
}

export function validateEvent(e: unknown): ValidationResult {
  if (!e || typeof e !== 'object') return { ok: false, reason: 'event must be an object' };
  const { type, ts, path, props } = e as Record<string, unknown>;
  if (!isEventType(type)) return { ok: false, reason: `unknown type ${String(type)}` };
  if (typeof ts !== 'string' || Number.isNaN(Date.parse(ts))) return { ok: false, reason: 'ts must be ISO8601' };
  if (typeof path !== 'string' || !path.startsWith('/') || path.length > 200) {
    return { ok: false, reason: 'path must be an absolute path' };
  }
  if (!props || typeof props !== 'object' || Array.isArray(props)) return { ok: false, reason: 'props must be an object' };

  const spec = SPECS[type];
  const record = props as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!(key in spec.required) && !(spec.optional && key in spec.optional)) {
      return { ok: false, reason: `props.${key} is not allowed for ${type}` };
    }
  }
  for (const [key, check] of Object.entries(spec.required)) {
    if (!check(record[key])) return { ok: false, reason: `props.${key} is invalid` };
  }
  for (const [key, check] of Object.entries(spec.optional ?? {})) {
    if (key in record && !check(record[key])) return { ok: false, reason: `props.${key} is invalid` };
  }
  return { ok: true };
}

/** Strips query and hash: only the path is ever stored. */
export function sanitizePath(p: string): string {
  const cut = p.search(/[?#]/);
  const path = cut === -1 ? p : p.slice(0, cut);
  return path || '/';
}
