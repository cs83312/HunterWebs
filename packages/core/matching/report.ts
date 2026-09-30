// Basic assessment report — FR-010. Rule-based and deterministic; the competency database will refine
// the directions once confirmed profiles exist (FR-031).
import type { Level, MatchInput, Recommendation } from './index';

export interface AssessmentReport {
  positioning: string;
  directions: string[];
}

const LEVEL_LABEL: Record<Level, string> = {
  junior: '累積基礎經驗的新進人才',
  mid: '具備獨立作業能力的中階人才',
  senior: '能帶領專案的資深人才',
  executive: '具決策視野的高階人才',
};

/** Suggested job directions per top-level specialty code. */
const DIRECTIONS_BY_ROOT: Record<string, string[]> = {
  semi: ['製程整合', '良率提升', '先進封裝', '設備與製程研發'],
  finance: ['風險管理', '財富管理', '數位金融', '授信與法金'],
  management: ['事業單位主管', '營運管理', '策略規劃', '組織轉型'],
  tech: ['軟體工程', '雲端與平台', '資料工程', '產品技術管理'],
};

const DIRECTION_LABEL: Record<string, string> = {
  deepen: '技術深耕型職位',
  manage: '團隊管理職',
  switch: '跨產業轉職機會',
  global: '外商或海外職缺',
};

const GENERIC = ['與目前經驗相近的職缺', '具成長空間的團隊'];

export function buildReport(input: MatchInput, recommendations: Recommendation[]): AssessmentReport {
  const roots = [...new Set(input.specialties.map((s) => s.split('.')[0]))].sort();
  const years = Math.max(0, Math.round(input.years));

  const positioning =
    `你有 ${years} 年相關經驗，屬於${LEVEL_LABEL[input.level]}。` +
    (recommendations.length > 0
      ? `我們找到 ${recommendations.length} 位專長與地區相符的顧問，可以陪你規劃下一步。`
      : '目前沒有專長完全相符的顧問，建議先和公司顧問聊聊，找出最適合的方向。');

  const directions: string[] = [];
  if (input.direction && DIRECTION_LABEL[input.direction]) directions.push(DIRECTION_LABEL[input.direction]);
  for (const root of roots) {
    for (const d of DIRECTIONS_BY_ROOT[root] ?? []) {
      if (!directions.includes(d)) directions.push(d);
    }
  }
  for (const d of GENERIC) if (directions.length < 1) directions.push(d);

  return { positioning, directions: directions.slice(0, 5) };
}
