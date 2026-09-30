// Where "預約服務" goes — FR-005, FR-034, edge cases (no / invalid LINE URL, paused consultant).
import qrcode from 'qrcode-generator';

const LINE_URL_RE = /^https:\/\/(line\.me|lin\.ee)\//;

export interface BookingSource {
  status: 'active' | 'paused';
  lineUrl: string | null;
  lineId: string | null;
}

export interface CompanyLine {
  lineUrl: string;
  lineId: string;
}

export interface Booking {
  href: string;
  lineId: string;
  target: 'consultant' | 'company';
}

export function resolveBooking(c: BookingSource | null, company: CompanyLine): Booking {
  if (c && c.status === 'active' && c.lineUrl && LINE_URL_RE.test(c.lineUrl)) {
    return { href: c.lineUrl, lineId: c.lineId ?? '', target: 'consultant' };
  }
  return { href: company.lineUrl, lineId: company.lineId, target: 'company' };
}

/** QR code as an inline SVG string, generated at build time so no QR library ships to the browser (R12). */
export function qrSvg(text: string, cellSize = 4): string {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize, margin: 2, scalable: true }).replace('<svg ', '<svg role="img" aria-label="LINE QR Code" ');
}
