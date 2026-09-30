// T021 [US1] First-touch traffic source capture — research.md R7, US6-2
import { beforeEach, describe, expect, it } from 'vitest';
import { captureSource } from '../../src/lib/source';

let store: Storage;
beforeEach(() => {
  window.sessionStorage.clear();
  store = window.sessionStorage;
});

describe('captureSource', () => {
  it('captures utm params and the referrer host', () => {
    const src = captureSource(
      new URL('https://hunterwebs.tw/?utm_source=fb&utm_medium=cpc&utm_campaign=semi-q4'),
      'https://www.facebook.com/some/path?x=1',
      store,
    );
    expect(src).toEqual({
      utmSource: 'fb',
      utmMedium: 'cpc',
      utmCampaign: 'semi-q4',
      referrerHost: 'www.facebook.com',
    });
  });

  it('keeps the FIRST touch for the rest of the session', () => {
    captureSource(new URL('https://hunterwebs.tw/?utm_source=fb&utm_campaign=semi-q4'), '', store);
    const second = captureSource(new URL('https://hunterwebs.tw/consultants?utm_source=google&utm_campaign=other'), '', store);
    expect(second.utmSource).toBe('fb');
    expect(second.utmCampaign).toBe('semi-q4');
  });

  it('ignores non-utm query params', () => {
    const src = captureSource(new URL('https://hunterwebs.tw/?utm_source=fb&email=a@b.com&gclid=123'), '', store);
    expect(Object.keys(src).sort()).toEqual(['referrerHost', 'utmCampaign', 'utmMedium', 'utmSource']);
    expect(JSON.stringify(src)).not.toContain('a@b.com');
  });

  it('no utm and no referrer → all fields null', () => {
    expect(captureSource(new URL('https://hunterwebs.tw/'), '', store)).toEqual({
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      referrerHost: null,
    });
  });

  it('referrerHost keeps the domain only', () => {
    const src = captureSource(new URL('https://hunterwebs.tw/'), 'https://news.example.com/a/b?c=d#e', store);
    expect(src.referrerHost).toBe('news.example.com');
  });
});
