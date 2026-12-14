// Admin shell (US3, FR-032, FR-033): session check, role-aware navigation, section routing.
// Role checks here only shape the UI — the database enforces every permission (constitution V).
import { useEffect, useState } from 'preact/hooks';
import { browserDb } from '../../lib/supabase-browser';
import Articles from './Articles';
import Competency from './Competency';
import Consultants from './Consultants';
import Dashboard from './Dashboard';
import Exports from './Exports';
import Home from './Home';
import Leads from './Leads';
import { withBase } from '../../lib/base';

export type Section = 'home' | 'leads' | 'consultants' | 'articles' | 'dashboard' | 'exports' | 'competency';

export interface Me {
  userId: string;
  email: string;
  role: 'consultant' | 'admin';
  consultantId: string | null;
  canReviewArticles: boolean;
}

const NAV: { section: Section; href: string; label: string; adminOnly?: boolean }[] = [
  { section: 'leads', href: withBase('/admin/leads'), label: '我的推薦名單' },
  { section: 'articles', href: withBase('/admin/articles'), label: '文章' },
  { section: 'consultants', href: withBase('/admin/consultants'), label: '顧問管理', adminOnly: true },
  { section: 'dashboard', href: withBase('/admin/dashboard'), label: '儀表板', adminOnly: true },
  { section: 'exports', href: withBase('/admin/exports'), label: '匯出', adminOnly: true },
  { section: 'competency', href: withBase('/admin/competency'), label: '職能資料庫' },
];

const ADMIN_ONLY = new Set(NAV.filter((n) => n.adminOnly).map((n) => n.section));

export function Forbidden() {
  return (
    <div class="notice notice-warn">
      <strong>沒有權限</strong>：這個頁面只有管理者可以使用。
    </div>
  );
}

export default function AdminApp({ section }: { section: Section }) {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = browserDb();
    (async () => {
      const { data } = await db.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        location.replace(withBase('/admin/login'));
        return;
      }
      const { data: staff, error: e } = await db
        .from('staff')
        .select('user_id, role, consultant_id, can_review_articles')
        .eq('user_id', user.id)
        .maybeSingle();
      if (e || !staff) {
        setError('這個帳號沒有後台權限，請聯絡管理者。');
        return;
      }
      setMe({
        userId: staff.user_id,
        email: user.email ?? '',
        role: staff.role,
        consultantId: staff.consultant_id,
        canReviewArticles: staff.can_review_articles,
      });
    })();
  }, []);

  const logout = async () => {
    await browserDb().auth.signOut();
    location.replace(withBase('/admin/login'));
  };

  if (error) return <p class="notice notice-error">{error}</p>;
  if (!me) return <p class="muted">載入中…</p>;

  const nav = NAV.filter((n) => !n.adminOnly || me.role === 'admin');
  const allowed = !ADMIN_ONLY.has(section) || me.role === 'admin';

  return (
    <div class="admin-shell">
      <header class="row-between">
        <p class="small muted m-0">
          {me.email}（{me.role === 'admin' ? '管理者' : '顧問'}）
        </p>
        <button type="button" class="btn-ghost" onClick={logout}>
          登出
        </button>
      </header>
      <nav class="admin-nav" aria-label="後台選單">
        <ul>
          {nav.map((n) => (
            <li key={n.section}>
              <a href={n.href} aria-current={n.section === section ? 'page' : undefined}>
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <section>
        {!allowed ? (
          <Forbidden />
        ) : section === 'home' ? (
          <Home me={me} />
        ) : section === 'leads' ? (
          <Leads me={me} />
        ) : section === 'consultants' ? (
          <Consultants />
        ) : section === 'articles' ? (
          <Articles me={me} />
        ) : section === 'dashboard' ? (
          <Dashboard />
        ) : section === 'exports' ? (
          <Exports />
        ) : (
          <Competency me={me} />
        )}
      </section>
    </div>
  );
}
