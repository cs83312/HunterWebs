// Browser side of "預約服務" (FR-005..008, research R12): record booking_click, then open LINE on phones or
// show the QR code + LINE ID on desktops. Works for static pages and for links rendered by islands.
import { flush, track } from './analytics';

const isDesktop = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

async function ensureQr(link: HTMLAnchorElement): Promise<HTMLElement> {
  const id = link.getAttribute('aria-controls');
  const existing = id ? document.getElementById(id) : null;
  if (existing) return existing;

  // Islands (e.g. the assessment report) have no build-time QR: generate it on demand.
  const { default: qrcode } = await import('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(link.href);
  qr.make();
  const panel = document.createElement('div');
  panel.className = 'line-qr';
  panel.dataset.testid = 'line-qr';
  panel.id = `qr-${Math.random().toString(36).slice(2)}`;
  panel.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  panel.querySelector('svg')?.setAttribute('aria-label', 'LINE QR Code');
  panel.querySelector('svg')?.setAttribute('role', 'img');
  const caption = document.createElement('p');
  caption.className = 'small';
  const lineId = link.dataset.lineId;
  caption.textContent = lineId ? `用手機 LINE 掃描，或搜尋 ID：${lineId}` : '用手機 LINE 掃描加入好友';
  panel.append(caption);
  panel.hidden = true;
  link.insertAdjacentElement('afterend', panel);
  link.setAttribute('aria-controls', panel.id);
  return panel;
}

function onClick(e: MouseEvent) {
  const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[data-booking]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;

  track({ type: 'booking_click', props: { consultant: link.dataset.consultant ?? 'company', from: link.dataset.from ?? 'profile' } });
  // LINE opens in a new tab, so this page stays alive: a keepalive fetch delivers the event reliably.
  void flush('fetch');

  if (isDesktop()) {
    e.preventDefault();
    void ensureQr(link).then((panel) => {
      panel.hidden = false;
      link.setAttribute('aria-expanded', 'true');
    });
  }
}

export function initBooking(): void {
  document.addEventListener('click', onClick);
}
