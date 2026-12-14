// Aptitude test, one question at a time (US4, FR-015, FR-016, FR-018). Results are anonymous; the draft
// (answers + position) stays on this device.
import type { ComponentChildren, VNode } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { track } from '../lib/analytics';
import { createDraftStore } from '../lib/draft';
import type { QuestionContent } from '../lib/content';

interface Props {
  setId: string;
  setVersion: number;
  questions: QuestionContent[];
  dimensions: { code: string; name: string }[];
  company: { lineUrl: string; lineId: string };
  /** Page heading and intro from Astro, kept in the canvas section. */
  children?: ComponentChildren;
}

interface Result {
  scores: Record<string, number>;
  suggestedJobs: string[];
}

const SCALE = [
  { value: 1, label: '非常不同意' },
  { value: 2, label: '不同意' },
  { value: 3, label: '普通' },
  { value: 4, label: '同意' },
  { value: 5, label: '非常同意' },
];

const INDEX_KEY = '__index';

export default function AptitudeTest({ setId, setVersion, questions, dimensions, company, children }: Props) {
  // Page rhythm (004 contracts/page-rhythm.md): canvas (intro + test) → soft (result).
  const frame = (body: VNode | null, result?: VNode) => (
    <>
      <section class="section" data-surface="canvas">
        <div class="container">
          {children}
          {body}
        </div>
      </section>
      {result && (
        <section class="section" data-surface="soft" aria-label="測驗結果">
          <div class="container">{result}</div>
        </section>
      )}
    </>
  );

  const store = useMemo(
    () => (typeof localStorage === 'undefined' ? null : createDraftStore('aptitude', setVersion, localStorage)),
    [setVersion],
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [resume, setResume] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const started = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (store?.hasDraft()) setResume(true);
  }, [store]);

  const total = questions.length;
  const q = questions[index];
  const current = q ? answers[q.id] : undefined;

  const persist = (next: Record<string, number>, nextIndex: number) => {
    store?.save({ ...next, [INDEX_KEY]: nextIndex });
  };

  const choose = (value: number) => {
    if (!started.current) {
      started.current = true;
      track({ type: 'aptitude_start', props: { setVersion } });
    }
    const next = { ...answers, [q.id]: value };
    setAnswers(next);
    persist(next, index);
    setAlert(null);
  };

  const go = (to: number) => {
    setIndex(to);
    persist(answers, to);
    setAlert(null);
    queueMicrotask(() => headingRef.current?.focus());
  };

  const submit = async () => {
    const missing = questions.filter((x) => !answers[x.id]);
    if (missing.length > 0) {
      setAlert(`還有 ${missing.length} 題沒有回答。`);
      go(questions.indexOf(missing[0]));
      return;
    }
    setBusy(true);
    setAlert(null);
    try {
      const res = await fetch('/api/aptitude', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ setId, answers }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 201 && data) {
        store?.clear();
        track({ type: 'aptitude_complete', props: { setVersion } });
        setResult({ scores: data.scores, suggestedJobs: data.suggestedJobs });
        return;
      }
      setAlert(data?.error?.message ?? '系統暫時無法計分，你的答案都還在，請稍後再試。');
    } catch {
      setAlert('網路連線不穩定，你的答案都還在，請稍後再試。');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return frame(
      null,
      <div class="report" aria-live="polite">
        <section class="card">
          <h2>你的特質剖析</h2>
          <ul class="list-plain stack-sm">
            {dimensions.map((d) => (
              <li data-testid="dimension-score" key={d.code}>
                <div class="row-between">
                  <span>{d.name}</span>
                  <strong>{result.scores[d.code] ?? 0}</strong>
                </div>
                <div class="progress-bar" aria-hidden="true">
                  <span style={`width:${result.scores[d.code] ?? 0}%`} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section class="card">
          <h2>適合你的職務類型</h2>
          <ul>
            {result.suggestedJobs.map((j) => (
              <li data-testid="suggested-job" key={j}>
                {j}
              </li>
            ))}
          </ul>
          <p class="muted small">這是依你的作答整理的初步建議；想更了解結果，可以請顧問幫你解讀。</p>
          <div class="booking">
            <a
              class="btn btn-line btn-secondary"
              href={company.lineUrl}
              target="_blank"
              rel="noopener"
              data-booking
              data-consultant="company"
              data-from="aptitude"
              data-line-id={company.lineId}
            >
              請顧問進一步解讀
            </a>
          </div>
        </section>
      </div>,
    );
  }

  if (resume) {
    return frame(
      <div class="card">
        <p>你上次的測驗還沒完成，要從上次的進度繼續嗎？</p>
        <div class="btn-row">
          <button
            type="button"
            class="btn-primary"
            onClick={() => {
              const saved = (store?.load() ?? {}) as Record<string, number>;
              const { [INDEX_KEY]: savedIndex, ...rest } = saved;
              const firstMissing = questions.findIndex((x) => !rest[x.id]);
              setAnswers(rest);
              setIndex(Math.min(Number(savedIndex ?? 0), firstMissing === -1 ? total - 1 : firstMissing));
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

  if (!q) return frame(null);
  const last = index === total - 1;

  return frame(
    <div class="form-grid">
      <div>
        <p class="progress" data-testid="progress">
          {index + 1} / {total}
        </p>
        <div class="progress-bar" aria-hidden="true">
          <span style={`width:${((index + 1) / total) * 100}%`} />
        </div>
      </div>
      <fieldset class="question" data-testid="question" key={q.id}>
        <legend class="prompt">
          <span ref={headingRef} tabIndex={-1}>
            {q.prompt}
          </span>
        </legend>
        <p class="small muted" id="scale-help">
          1 = 非常不同意，5 = 非常同意
        </p>
        <div class="options-inline" aria-describedby="scale-help">
          {SCALE.map((s) => (
            <label class="option" key={s.value} title={s.label}>
              <input type="radio" name={`q-${q.id}`} value={String(s.value)} checked={current === s.value} onChange={() => choose(s.value)} />
              <span>{s.value}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {alert && (
        <div role="alert" class="notice notice-error">
          {alert}
        </div>
      )}
      <div class="btn-row">
        {index > 0 && (
          <button type="button" class="btn-ghost" onClick={() => go(index - 1)}>
            上一題
          </button>
        )}
        {last ? (
          <button type="button" class="btn-primary" disabled={busy || !current} onClick={submit}>
            {busy ? '計分中…' : '送出'}
          </button>
        ) : (
          <button type="button" class="btn-primary" disabled={!current} onClick={() => go(index + 1)}>
            下一題
          </button>
        )}
      </div>
    </div>,
  );
}
