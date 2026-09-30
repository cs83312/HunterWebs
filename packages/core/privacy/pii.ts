// Detects contact details typed into free-text answers — http-api.md 422 pii_in_answers, constitution II.

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// Taiwan mobile: 09xx-xxx-xxx / 09xxxxxxxx / +886 9xx xxx xxx (any of space, dash, dot as separators).
const MOBILE = /(?:\+?886[\s-]?|0)9\d{2}[\s.-]?\d{3}[\s.-]?\d{3}(?!\d)/;
// Landline: (02)2345-6789, 02-2345-6789, 04 2345 6789.
const LANDLINE = /(?:\(0\d{1,2}\)|(?<!\d)0\d{1,2}[\s-])\s?\d{3,4}[\s-]?\d{4}(?!\d)/;

export function containsPii(text: string): boolean {
  if (!text) return false;
  return EMAIL.test(text) || MOBILE.test(text) || LANDLINE.test(text);
}

/** True if any string anywhere inside `value` (object, array or scalar) contains PII. */
export function valueContainsPii(value: unknown): boolean {
  if (typeof value === 'string') return containsPii(value);
  if (Array.isArray(value)) return value.some(valueContainsPii);
  if (value && typeof value === 'object') return Object.values(value).some(valueContainsPii);
  return false;
}
