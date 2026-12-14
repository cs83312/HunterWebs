// Assessment questionnaire → report with 1–3 consultants (US2, FR-009..014, FR-016).
// Answers are drafted on this device only; contact details are optional, need consent, and are never drafted.
import type { ComponentChildren, VNode } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getConsent, track } from '../lib/analytics';
import { createDraftStore, type Answers } from '../lib/draft';
import { captureSource, hasAnySource } from '../lib/source';
import type { QuestionContent } from '../lib/content';
import { withBase } from '../lib/base';

interface Props {
  setId: string;
  setVersion: number;
  questions: QuestionContent[];
  specialties: { code: string; name: string; parent: string | null }[];
  regions: { code: string; name: string }[];
  consentVersion: string;
  consentText: string;
  /** Page heading and intro from Astro, kept in the canvas section above the form or report. */
  children?: ComponentChildren;
}

interface Recommendation {
  slug: string;
  name: string;
  photoUrl: string | null;
  reasons: string[];
  booking: { lineUrl: string; lineId: string };
}

interface Result {
  report: { positioning: string; directions: string[] };
  recommendations: Recommendation[];
  fallback: { reason: string; booking: { lineUrl: string; lineId: string } } | null;
}

type Contact = { name: string; email: string; phone: string; lineId: string };
const EMPTY_CONTACT: Contact = { name: '', email: '', phone: '', lineId: '' };

const answered = (v: unknown) =>
  v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '') && !(Array.isArray(v) && v.length === 0) && !(typeof v === 'number' && Number.isNaN(v));

function QuestionField({
  q,
  index,
  value,
  invalid,
  onChange,
  specialties,
  regions,
}: {
  q: QuestionContent;
  index: number;
  value: unknown;
  invalid: boolean;
  onChange: (v: unknown) => void;
  specialties: Props['specialties'];
  regions: Props['regions'];
}) {
  const id = `q-${index}`;
  const errorId = `${id}-error`;
  const heading = (
    <legend class="prompt">
      {index + 1}. {q.prompt}
      {q.required && <span class="muted small">（必填）</span>}
    </legend>
  );
  const error = invalid ? (
    <p class="error" id={errorId}>
      請回答這一題
    </p>
  ) : null;

  const checkboxes = (items: { value: string; label: string; child?: boolean }[]) => {
    const current = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div class="options-inline">
        {items.map((it) => (
          <label class={`option ${it.child ? 'indent-xxs' : 'weight-medium'}`} key={it.value}>
            <input
              type="checkbox"
              name={id}
              value={it.value}
              checked={current.includes(it.value)}
              onChange={(e) => {
                const on = (e.target as HTMLInputElement).checked;
                onChange(on ? [...current, it.value] : current.filter((x) => x !== it.value));
              }}
            />
            {it.label}
          </label>
        ))}
      </div>
    );
  };

  const radios = (items: { value: string; label: string }[]) => (
    <div class="options-inline">
      {items.map((it) => (
        <label class="option" key={it.value}>
          <input type="radio" name={id} value={it.value} checked={value === it.value} onChange={() => onChange(it.value)} />
          {it.label}
        </label>
      ))}
    </div>
  );

  let body;
  if (q.type === 'specialty') {
    const items = specialties
      .filter((s) => !s.parent)
      .flatMap((t) => [
        { value: t.code, label: t.name },
        ...specialties.filter((s) => s.parent === t.code).map((s) => ({ value: s.code, label: s.name, child: true })),
      ]);
    body = checkboxes(items);
  } else if (q.type === 'region') {
    body = radios(regions.map((r) => ({ value: r.code, label: r.name })));
  } else if (q.type === 'years') {
    const opts = q.options as { min?: number; max?: number };
    body = (
      <label class="field max-w-field">
        <span>年資（年）</span>
        <input
          type="number"
          inputMode="numeric"
          min={opts.min ?? 0}
          max={opts.max ?? 50}
          value={typeof value === 'number' ? String(value) : ''}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={invalid ? errorId : undefined}
          onInput={(e) => {
            const raw = (e.target as HTMLInputElement).value;
            onChange(raw === '' ? undefined : Number(raw));
          }}
        />
      </label>
    );
  } else {
    const choices = ((q.options as { choices?: { value: string; label: string }[] }).choices ?? []).map((c) => ({
      value: c.value,
      label: c.label,
    }));
    body = q.type === 'multi' ? checkboxes(choices) : radios(choices);
  }

  return (
    <fieldset class="question" data-testid="question" aria-invalid={invalid ? 'true' : 'false'} aria-describedby={invalid ? errorId : undefined}>
      {heading}
      {body}
      {error}
    </fieldset>
  );
}

export default function AssessmentForm(props: Props) {
  const { setId, setVersion, questions } = props;
  const store = useMemo(
    () => (typeof localStorage === 'undefined' ? null : createDraftStore('assessment', setVersion, localStorage)),
    [setVersion],
  );
  const [answers, setAnswers] = useState<Answers>({});
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT);
  const [consent, setConsentChecked] = useState(false);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [alert, setAlert] = useState<string | null>(null);
  const [resume, setResume] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const started = useRef(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (store?.hasDraft()) setResume(true);
  }, [store]);

  useEffect(() => {
    if (result) reportRef.current?.focus();
  }, [result]);

  // Page rhythm (004 contracts/page-rhythm.md): canvas (intro + form) → dark (report, once it exists).
  const frame = (body: VNode | null, report?: VNode, next?: VNode) => (
    <>
      <section class="section" data-surface="canvas">
        <div class="container">
          {props.children}
          {body}
        </div>
      </section>
      {report && (
        <section class="section" data-surface="dark" aria-label="評估結果">
          <div class="container">{report}</div>
        </section>
      )}
      {/* soft between the dark report and the dark footer keeps neighbouring surfaces different */}
      {next && (
        <section class="section" data-surface="soft" aria-labelledby="next-steps">
          <div class="container">{next}</div>
        </section>
      )}
    </>
  );

  const update = (qid: string, v: unknown) => {
    if (!started.current) {
      started.current = true;
      track({ type: 'assessment_start', props: { setVersion } });
    }
    setAnswers((prev) => {
      const next = { ...prev, [qid]: v };
      if (v === undefined) delete next[qid];
      store?.save(next);
      return next;
    });
    if (answered(v)) setInvalid((prev) => (prev.has(qid) ? new Set([...prev].filter((x) => x !== qid)) : prev));
  };

  const count = questions.filter((q) => answered(answers[q.id])).length;
  const hasContact = Object.values(contact).some((v) => v.trim() !== '');

  const submit = async (e: Event) => {
    e.preventDefault();
    setAlert(null);
    const missing = questions.filter((q) => q.required && !answered(answers[q.id])).map((q) => q.id);
    if (missing.length > 0) {
      setInvalid(new Set(missing));
      setAlert(`還有 ${missing.length} 題必填題沒有回答，已用紅框標示。`);
      document.querySelector<HTMLElement>(`[data-qid="${missing[0]}"] input`)?.focus();
      return;
    }
    if (hasContact && !consent) {
      setAlert('需勾選同意或清除聯絡資訊，才能送出。');
      return;
    }

    let source = null;
    if (getConsent() === 'accepted') {
      try {
        const s = captureSource(new URL(location.href), document.referrer, sessionStorage);
        if (hasAnySource(s)) source = s;
      } catch {
        // no attribution
      }
    }
    const body = {
      setId,
      answers,
      ...(hasContact
        ? {
            contact: {
              name: contact.name.trim() || null,
              email: contact.email.trim() || null,
              phone: contact.phone.trim() || null,
              lineId: contact.lineId.trim() || null,
              consentVersion: props.consentVersion,
            },
          }
        : {}),
      ...(source ? { source } : {}),
    };

    setBusy(true);
    try {
      const res = await fetch('/api/assessments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 201 && data) {
        store?.clear();
        track({
          type: 'assessment_complete',
          props: { setVersion, recCount: data.recommendations.length, withContact: hasContact },
        });
        setResult(data as Result);
        return;
      }
      const err = data?.error as { code?: string; message?: string; fields?: Record<string, string> } | undefined;
      if (err?.code === 'missing_required' && err.fields) setInvalid(new Set(Object.keys(err.fields)));
      if (err?.code === 'set_retired') {
        setAlert('問卷已經更新，請重新整理頁面；仍然適用的答案會保留。');
        return;
      }
      setAlert(err?.message ?? '系統暫時無法儲存，你的答案都還在，請稍後再試。');
    } catch {
      setAlert('網路連線不穩定，你的答案都還在，請稍後再試。');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return frame(
      null,
      <div class="report" data-testid="report" ref={reportRef} tabIndex={-1} aria-live="polite">
        <section class="card">
          <h2>你的職涯定位</h2>
          <p>{result.report.positioning}</p>
          <h3>建議關注的職缺方向</h3>
          <ul>
            {result.report.directions.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </section>
        {result.recommendations.length > 0 ? (
          <section>
            <h2>推薦顧問</h2>
            <div class="grid">
              {result.recommendations.map((r) => (
                <article class="card consultant-card" data-testid="recommendation" data-slug={r.slug} key={r.slug}>
                  <header>
                    {r.photoUrl ? (
                      <img class="avatar" src={r.photoUrl} alt="" width={64} height={64} />
                    ) : (
                      <span class="avatar avatar-fallback" aria-hidden="true">
                        {[...r.name][0]}
                      </span>
                    )}
                    <h3>
                      <a href={withBase(`/consultants/${r.slug}`)}>{r.name}</a>
                    </h3>
                  </header>
                  <ul class="reasons" data-testid="reasons" aria-label="推薦理由">
                    {r.reasons.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <div class="booking">
                    <a
                      class="btn btn-line btn-on-dark"
                      href={r.booking.lineUrl}
                      target="_blank"
                      rel="noopener"
                      data-booking
                      data-consultant={r.slug}
                      data-from="report"
                      data-line-id={r.booking.lineId}
                    >
                      預約服務
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          result.fallback && (
            <section class="card" data-testid="fallback">
              <h2>建議先和公司顧問聊聊</h2>
              <p>{result.fallback.reason}</p>
              <div class="booking">
                <a
                  class="btn btn-line btn-on-dark"
                  href={result.fallback.booking.lineUrl}
                  target="_blank"
                  rel="noopener"
                  data-booking
                  data-consultant="company"
                  data-from="report"
                  data-line-id={result.fallback.booking.lineId}
                >
                  聯繫公司官方 LINE
                </a>
              </div>
            </section>
          )
        )}
      </div>,
      <>
        <h2 id="next-steps">下一步</h2>
        <div class="btn-row">
          <a class="btn btn-secondary" href={withBase('/consultants')}>
            看所有顧問
          </a>
          <button
            type="button"
            class="btn-ghost"
            onClick={() => {
              setResult(null);
              setAnswers({});
              setContact(EMPTY_CONTACT);
              setConsentChecked(false);
              started.current = false;
            }}
          >
            重新作答
          </button>
        </div>
      </>,
    );
  }

  if (resume) {
    return frame(
      <div class="card">
        <p>你上次有還沒送出的作答，要從上次的進度繼續嗎？</p>
        <div class="btn-row">
          <button
            type="button"
            class="btn-primary"
            onClick={() => {
              setAnswers(store?.load() ?? {});
              started.current = true;
              setResume(false);
            }}
          >
            繼續上次作答
          </button>
          <button
            type="button"
            class="btn-ghost"
            onClick={() => {
              store?.clear();
              setResume(false);
            }}
          >
            重新開始
          </button>
        </div>
      </div>,
    );
  }

  return frame(
    <form class="form-grid" onSubmit={submit} noValidate>
      <div>
        <p class="progress" data-testid="progress">
          共 {questions.length} 題・已回答 {count} 題
        </p>
        <div class="progress-bar" aria-hidden="true">
          <span style={`width:${(count / Math.max(questions.length, 1)) * 100}%`} />
        </div>
      </div>

      {questions.map((q, i) => (
        <div data-qid={q.id} key={q.id}>
          <QuestionField
            q={q}
            index={i}
            value={answers[q.id]}
            invalid={invalid.has(q.id)}
            onChange={(v) => update(q.id, v)}
            specialties={props.specialties}
            regions={props.regions}
          />
        </div>
      ))}

      <fieldset class="question">
        <legend class="prompt">想讓推薦的顧問主動聯絡你嗎？（選填）</legend>
        <p class="small muted">不填也能看到完整報告。填了的話，只有被推薦的顧問和管理者看得到。</p>
        <div class="form-grid">
          <label class="field">
            姓名
            <input type="text" autoComplete="name" maxLength={40} value={contact.name} onInput={(e) => setContact({ ...contact, name: (e.target as HTMLInputElement).value })} />
          </label>
          <label class="field">
            Email
            <input type="email" autoComplete="email" value={contact.email} onInput={(e) => setContact({ ...contact, email: (e.target as HTMLInputElement).value })} />
          </label>
          <label class="field">
            電話
            <input type="tel" autoComplete="tel" maxLength={30} value={contact.phone} onInput={(e) => setContact({ ...contact, phone: (e.target as HTMLInputElement).value })} />
          </label>
          <label class="field">
            LINE ID
            <input type="text" maxLength={40} value={contact.lineId} onInput={(e) => setContact({ ...contact, lineId: (e.target as HTMLInputElement).value })} />
          </label>
          <label class="option consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsentChecked((e.target as HTMLInputElement).checked)} />
            <span>{props.consentText}</span>
          </label>
          {hasContact && (
            <button type="button" class="btn-ghost" onClick={() => { setContact(EMPTY_CONTACT); setConsentChecked(false); }}>
              清除聯絡資訊
            </button>
          )}
        </div>
      </fieldset>

      {alert && (
        <div role="alert" class="notice notice-error">
          {alert}
        </div>
      )}

      <div class="btn-row">
        <button type="submit" class="btn-primary" disabled={busy}>
          {busy ? '產生報告中…' : '送出'}
        </button>
      </div>
    </form>,
  );
}
