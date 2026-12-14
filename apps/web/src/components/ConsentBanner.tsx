// Tracking consent banner (FR-025, research R7). Declining keeps every feature working.
import { useEffect, useState } from 'preact/hooks';
import { getConsent, setConsent } from '../lib/analytics';

export default function ConsentBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(getConsent() === 'unset');
  }, []);

  if (!open) return null;

  const choose = (v: 'accepted' | 'declined') => {
    setConsent(v);
    setOpen(false);
  };

  return (
    <section class="consent-banner" role="region" aria-label="追蹤同意">
      <p>
        我們想用<strong>匿名</strong>的方式統計瀏覽與點擊，改善網站與顧問媒合，不會記錄你的姓名或聯絡方式。
        拒絕也不影響任何功能。
      </p>
      <div class="btn-row">
        <button type="button" class="btn-primary" onClick={() => choose('accepted')}>
          同意
        </button>
        <button type="button" class="btn-on-dark" onClick={() => choose('declined')}>
          拒絕
        </button>
      </div>
    </section>
  );
}
