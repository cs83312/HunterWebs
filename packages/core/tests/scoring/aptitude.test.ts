// T052 [US4] Aptitude scoring — FR-015, research.md R8
import { describe, expect, it } from 'vitest';
import { MissingAnswersError, scoreAptitude, type AptitudeSet } from '../../scoring/aptitude';

// Mirrors the aptitude v1 set in supabase/seed.sql.
const dims = ['analytical', 'people', 'execution', 'innovation'] as const;
const reverseIds = new Set(['q03', 'q06']);
const set: AptitudeSet = {
  questions: Array.from({ length: 12 }, (_, i) => {
    const id = `q${String(i + 1).padStart(2, '0')}`;
    return { id, dimension: dims[Math.min(Math.floor(i / 3), 3)], reverse: reverseIds.has(id) };
  }),
  dimensions: [
    { code: 'analytical', name: '分析思考' },
    { code: 'people', name: '人際協作' },
    { code: 'execution', name: '執行推進' },
    { code: 'innovation', name: '創新探索' },
  ],
  jobMapping: [
    { dimensions: ['analytical'], jobs: ['資料分析師', '製程整合工程師', '財務分析師'] },
    { dimensions: ['people'], jobs: ['業務經理', '人資夥伴', '客戶成功經理'] },
    { dimensions: ['execution'], jobs: ['專案經理', '生產管理', '營運主管'] },
    { dimensions: ['innovation'], jobs: ['產品經理', '研發工程師', '新事業開發'] },
    { dimensions: ['analytical', 'innovation'], jobs: ['研發工程師', '資料科學家'] },
    { dimensions: ['people', 'execution'], jobs: ['營運主管', '團隊主管'] },
  ],
};

type Likert = 1 | 2 | 3 | 4 | 5;
const answerAll = (v: Likert) => Object.fromEntries(set.questions.map((q) => [q.id, v])) as Record<string, Likert>;

describe('scoreAptitude', () => {
  it('all 3s → every dimension is 50', () => {
    const { scores } = scoreAptitude(answerAll(3), set);
    expect(scores).toEqual({ analytical: 50, people: 50, execution: 50, innovation: 50 });
  });

  it('scores stay within 0–100', () => {
    for (const v of [1, 5] as const) {
      for (const s of Object.values(scoreAptitude(answerAll(v), set).scores)) {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    }
  });

  it('reverse-scored items count in the opposite direction', () => {
    // analytical = q01, q02 (normal) + q03 (reverse). 5,5 and reverse 1 → all max → 100.
    const answers = { ...answerAll(3), q01: 5, q02: 5, q03: 1 } as Record<string, Likert>;
    expect(scoreAptitude(answers, set).scores.analytical).toBe(100);
    const flipped = { ...answers, q03: 5 } as Record<string, Likert>;
    expect(scoreAptitude(flipped, set).scores.analytical).toBeLessThan(100);
  });

  it('returns ≥ 3 dimensions and ≥ 3 suggested jobs (FR-015)', () => {
    const result = scoreAptitude(answerAll(4), set);
    expect(Object.keys(result.scores).length).toBeGreaterThanOrEqual(3);
    expect(result.suggestedJobs.length).toBeGreaterThanOrEqual(3);
    expect(new Set(result.suggestedJobs).size).toBe(result.suggestedJobs.length);
  });

  it('strongest dimension drives the first suggestions', () => {
    const answers = answerAll(1);
    for (const id of ['q01', 'q02']) answers[id] = 5;
    answers.q03 = 1; // reverse → max
    const { suggestedJobs } = scoreAptitude(answers, set);
    expect(['資料分析師', '製程整合工程師', '財務分析師']).toContain(suggestedJobs[0]);
  });

  it('is deterministic', () => {
    const a = { ...answerAll(2), q04: 5, q10: 4 } as Record<string, Likert>;
    expect(scoreAptitude(a, set)).toEqual(scoreAptitude(a, set));
  });

  it('missing answers throw MissingAnswersError listing the question ids', () => {
    const answers = answerAll(3);
    delete answers.q05;
    delete answers.q11;
    try {
      scoreAptitude(answers, set);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(MissingAnswersError);
      expect((e as MissingAnswersError).questionIds.sort()).toEqual(['q05', 'q11']);
    }
  });
});
