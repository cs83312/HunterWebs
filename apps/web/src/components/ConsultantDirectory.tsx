// Directory with region / specialty filters (FR-001..003, US1-1..3). Rendered at build time and hydrated,
// so the full list is in the HTML even before JavaScript runs.
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { SpecialtyTree } from '@hunterwebs/core/matching/index';
import { track } from '../lib/analytics';
import { filterConsultants } from '../lib/filter';
import { withBase } from '../lib/base';

export interface DirectoryConsultant {
  slug: string;
  name: string;
  photoUrl: string | null;
  bio: string;
  serviceHours: string;
  specialties: string[];
  regions: string[];
  status: 'active' | 'paused';
  sortOrder: number;
  booking: { href: string; lineId: string; target: 'consultant' | 'company' };
  qrSvg: string;
}

interface Props {
  consultants: DirectoryConsultant[];
  specialties: { code: string; name: string; parent: string | null }[];
  regions: { code: string; name: string }[];
  tree: SpecialtyTree;
  company: { lineUrl: string; lineId: string };
  /** Page heading and intro from Astro, shown above the filters in the canvas section. */
  children?: ComponentChildren;
}

const initial = (name: string) => [...name][0] ?? '?';

function specialtyLabel(code: string, tree: SpecialtyTree) {
  const node = tree[code];
  if (!node) return code;
  return node.parent && tree[node.parent] ? `${tree[node.parent].name}・${node.name}` : node.name;
}

function Card({ c, tree, regionName }: { c: DirectoryConsultant; tree: SpecialtyTree; regionName: (code: string) => string }) {
  const qrId = `qr-card-${c.slug}`;
  return (
    <article class="card consultant-card" data-testid="consultant-card" data-slug={c.slug}>
      <header>
        {c.photoUrl ? (
          <img class="avatar" src={c.photoUrl} alt="" width={64} height={64} loading="lazy" />
        ) : (
          <span class="avatar avatar-fallback" aria-hidden="true">
            {initial(c.name)}
          </span>
        )}
        <div>
          <h3>
            <a href={withBase(`/consultants/${c.slug}`)}>{c.name}</a>
          </h3>
          <p class="small muted m-0">
            服務地區：{c.regions.map(regionName).join('、')}
          </p>
        </div>
      </header>
      <div>
        {c.specialties.slice(0, 3).map((s) => (
          <span class="tag" key={s}>
            {specialtyLabel(s, tree)}
          </span>
        ))}
      </div>
      <p class="small m-0">{c.bio}</p>
      <p class="small muted m-0">服務時間：{c.serviceHours}</p>
      <div class="actions">
        <div class="booking">
          <a
            class="btn btn-line btn-secondary"
            href={c.booking.href}
            target="_blank"
            rel="noopener"
            data-booking
            data-consultant={c.booking.target === 'company' ? 'company' : c.slug}
            data-from="card"
            data-line-id={c.booking.lineId}
            aria-controls={qrId}
            aria-expanded="false"
            aria-label={`預約服務：${c.name}`}
          >
            預約服務
          </a>
          <div class="line-qr" id={qrId} hidden>
            <div dangerouslySetInnerHTML={{ __html: c.qrSvg }} />
            <p class="small">{c.booking.lineId ? `LINE ID：${c.booking.lineId}` : '用手機 LINE 掃描'}</p>
          </div>
        </div>
        <a class="btn btn-ghost" href={withBase(`/consultants/${c.slug}`)}>
          看完整介紹
        </a>
      </div>
    </article>
  );
}

export default function ConsultantDirectory({ consultants, specialties, regions, tree, company, children }: Props) {
  const [selRegions, setRegions] = useState<string[]>([]);
  const [selSpecialties, setSpecialties] = useState<string[]>([]);

  const list = useMemo(
    () => filterConsultants(consultants, { regions: selRegions, specialties: selSpecialties }, tree),
    [consultants, selRegions, selSpecialties, tree],
  );

  const regionName = (code: string) => regions.find((r) => r.code === code)?.name ?? code;

  const toggle = (kind: 'regions' | 'specialties', code: string, on: boolean) => {
    const current = kind === 'regions' ? selRegions : selSpecialties;
    const next = on ? [...current, code] : current.filter((x) => x !== code);
    const nextRegions = kind === 'regions' ? next : selRegions;
    const nextSpecialties = kind === 'specialties' ? next : selSpecialties;
    if (kind === 'regions') setRegions(next);
    else setSpecialties(next);
    const count = filterConsultants(consultants, { regions: nextRegions, specialties: nextSpecialties }, tree).length;
    track({ type: 'filter_apply', props: { regions: nextRegions, specialties: nextSpecialties, resultCount: count } });
  };

  const clear = () => {
    setRegions([]);
    setSpecialties([]);
  };

  const tops = specialties.filter((s) => !s.parent);

  // Page rhythm (004 contracts/page-rhythm.md): canvas (heading + filters) → soft (results).
  return (
    <>
      <section class="section" data-surface="canvas">
        <div class="container">
      {children}
      <div class="filters">
        <fieldset>
          <legend>服務地區</legend>
          <div class="chips">
            {regions.map((r) => (
              <label class="chip" key={r.code}>
                <input
                  type="checkbox"
                  checked={selRegions.includes(r.code)}
                  onChange={(e) => toggle('regions', r.code, (e.target as HTMLInputElement).checked)}
                />
                <span>{r.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>專業領域</legend>
          <div class="chips">
            {tops.map((t) => [
              <label class="chip" key={t.code}>
                <input
                  type="checkbox"
                  checked={selSpecialties.includes(t.code)}
                  onChange={(e) => toggle('specialties', t.code, (e.target as HTMLInputElement).checked)}
                />
                <span>{t.name}</span>
              </label>,
              ...specialties
                .filter((s) => s.parent === t.code)
                .map((s) => (
                  <label class="chip child" key={s.code}>
                    <input
                      type="checkbox"
                      checked={selSpecialties.includes(s.code)}
                      onChange={(e) => toggle('specialties', s.code, (e.target as HTMLInputElement).checked)}
                    />
                    <span>{s.name}</span>
                  </label>
                )),
            ])}
          </div>
        </fieldset>
      </div>

      <div class="result-bar">
        <p data-testid="result-count" aria-live="polite" class="m-0">
          符合條件的顧問：<strong>{list.length} 位</strong>
        </p>
        {(selRegions.length > 0 || selSpecialties.length > 0) && list.length > 0 && (
          <button type="button" class="btn-ghost" onClick={clear}>
            清除篩選
          </button>
        )}
      </div>
        </div>
      </section>

      <section class="section" data-surface="soft" aria-label="顧問列表">
        <div class="container">
      {list.length === 0 ? (
        <div class="card empty">
          <p>
            <strong>目前無完全符合的顧問</strong>
          </p>
          <p class="muted">可以放寬條件，或直接聯繫公司官方 LINE，由我們幫你安排最合適的顧問。</p>
          <div class="btn-row row-center">
            <button type="button" class="btn-secondary" onClick={clear}>
              清除篩選
            </button>
            <a
              class="btn btn-line btn-secondary"
              href={company.lineUrl}
              target="_blank"
              rel="noopener"
              data-booking
              data-consultant="company"
              data-from="empty_filter"
              data-line-id={company.lineId}
            >
              聯繫公司官方 LINE
            </a>
          </div>
        </div>
      ) : (
        <div class="grid">
          {list.map((c) => (
            <Card key={c.slug} c={c} tree={tree} regionName={regionName} />
          ))}
        </div>
      )}
        </div>
      </section>
    </>
  );
}
