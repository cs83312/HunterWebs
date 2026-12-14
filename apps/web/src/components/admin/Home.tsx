// Admin landing: what to do next, plus the Supabase usage warning for admins (research R1).
import { useEffect, useState } from 'preact/hooks';
import { browserDb } from '../../lib/supabase-browser';
import type { Me } from './AdminApp';
import { withBase } from '../../lib/base';

interface Usage {
  bytes?: number;
  warn?: boolean;
  limit?: number;
  checkedAt?: string;
}

export default function Home({ me }: { me: Me }) {
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    if (me.role !== 'admin') return;
    browserDb()
      .rpc('admin_site_status')
      .then(({ data }) => {
        const row = (data as { usage: Usage }[] | null)?.[0];
        if (row) setUsage(row.usage);
      });
  }, [me.role]);

  const pct = usage?.bytes && usage.limit ? Math.round((usage.bytes / usage.limit) * 100) : null;

  return (
    <div class="form-grid">
      <h1>後台首頁</h1>
      {usage?.warn && (
        <p class="notice notice-warn">
          資料庫用量已達 {pct}%（免費方案上限的 70% 以上）。請決定要清理較舊的原始事件，或由業主決定是否升級方案。
        </p>
      )}
      <div class="grid">
        <div class="card">
          <h2>我的推薦名單</h2>
          <p class="muted">查看推薦你的求職者作答摘要；有同意留下聯絡資料的，可以直接聯繫。</p>
          <a class="btn btn-secondary" href={withBase('/admin/leads')}>
            查看名單
          </a>
        </div>
        <div class="card">
          <h2>名片資料</h2>
          <p class="muted">
            照片、專長、服務地區與 LINE 連結請在「顧問名片」Google 試算表中更新，約 5 分鐘內就會出現在網站上；如果格式有誤，試算表的 sync_status 欄會用中文告訴你怎麼修正。
          </p>
        </div>
        <div class="card">
          <h2>產業專欄</h2>
          <p class="muted">撰寫文章草稿、附上資料來源後送審，審核通過就會發布。</p>
          <a class="btn btn-secondary" href={withBase('/admin/articles')}>
            管理文章
          </a>
        </div>
      </div>
    </div>
  );
}
