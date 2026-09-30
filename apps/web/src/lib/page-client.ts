// Runs once on every public page: consent-gated page_view, first-touch source, booking links.
import { getConsent, initAnalytics, track } from './analytics';
import { initBooking } from './booking-client';
import { captureSource } from './source';

function recordSource() {
  try {
    captureSource(new URL(location.href), document.referrer, sessionStorage);
  } catch {
    // storage blocked: attribution is best-effort
  }
}

export function initPage(): void {
  initAnalytics();
  initBooking();

  const body = document.body;
  const pageView = () => {
    recordSource();
    const ref = body.dataset.ref;
    track({ type: 'page_view', props: { pageKind: body.dataset.pageKind ?? 'other', ...(ref ? { ref } : {}) } });
  };

  // Nothing is stored before consent (FR-025); accepting later counts the current page.
  if (getConsent() === 'accepted') pageView();
  addEventListener('hw:consent', (e) => {
    if ((e as CustomEvent).detail === 'accepted') pageView();
  });
}
