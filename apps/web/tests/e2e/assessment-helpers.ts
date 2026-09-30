// Drives the /assessment form (question order per supabase/seed.sql: specialty → years → region → direction).
import type { Page } from '@playwright/test';

export interface AssessmentAnswers {
  /** Specialty display name, e.g. 先進製程 or 金融 */
  specialty?: string;
  years?: number;
  /** Region display name, e.g. 新竹 */
  region?: string;
  /** Direction label, e.g. 技術深耕 */
  direction?: string;
}

const question = (page: Page, order: number) => page.getByTestId('question').nth(order - 1);

export async function fillAssessment(page: Page, a: AssessmentAnswers) {
  if (a.specialty) await question(page, 1).getByRole('checkbox', { name: a.specialty }).check();
  if (a.years !== undefined) await question(page, 2).getByRole('spinbutton').fill(String(a.years));
  if (a.region) await question(page, 3).getByRole('radio', { name: a.region }).check();
  if (a.direction) await question(page, 4).getByRole('radio', { name: a.direction }).check();
}

export const semiHsinchu: AssessmentAnswers = { specialty: '先進製程', years: 10, region: '新竹', direction: '技術深耕' };
export const financeKaohsiung: AssessmentAnswers = { specialty: '金融', years: 20, region: '高雄市', direction: '轉管理職' };

export async function submit(page: Page) {
  await page.getByRole('button', { name: '送出' }).click();
}
