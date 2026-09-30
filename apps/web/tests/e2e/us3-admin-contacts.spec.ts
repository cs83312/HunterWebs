// T049 [US3] Leads visibility and contact deletion — quickstart 2.6, 2.10; FR-014a, FR-014b
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED, serviceClient } from '../support/db';

test.use({ consent: 'decline' });

const EMAIL = 'lead-e2e@example.com';
let assessmentId: string;

test.beforeEach(async ({ page }) => {
  void page; // fixture reset runs first
  const db = serviceClient();
  const { data } = await db
    .from('assessments')
    .insert({
      set_id: SEED.questionSets.assessmentV1,
      answers: {},
      report: { positioning: '半導體製程資深工程師', directions: ['製程整合'] },
      fallback_to_company: false,
    })
    .select('id')
    .single();
  assessmentId = data!.id;
  await db.from('assessment_recommendations').insert({
    assessment_id: assessmentId,
    consultant_id: SEED.consultantIds['amy-lin'],
    rank: 1,
    score: 90,
    reasons: ['專精半導體・先進製程', '服務新竹'],
  });
  await db.schema('private').from('contacts').insert({
    assessment_id: assessmentId,
    name: '王小明',
    email: EMAIL,
    consent_version: SEED.consentVersion,
    consented_at: new Date().toISOString(),
    last_interaction_at: new Date().toISOString(),
  });
});

test('recommended consultant (amy) sees the lead with contact', async ({ page }) => {
  await loginAs(page, SEED.users.amy);
  await page.getByRole('link', { name: '我的推薦名單' }).click();
  const row = page.locator(`[data-testid="lead-row"][data-assessment-id="${assessmentId}"]`);
  await expect(row).toBeVisible();
  await expect(row.getByTestId('lead-contact')).toContainText(EMAIL);
});

test('non-recommended consultant (ben) sees nothing', async ({ page }) => {
  await loginAs(page, SEED.users.ben);
  await page.getByRole('link', { name: '我的推薦名單' }).click();
  await expect(page.getByTestId('lead-row')).toHaveCount(0);
  await expect(page.getByText(EMAIL)).toHaveCount(0);
});

test('admin deletes the contact; amy then sees only the anonymous summary', async ({ page, browser }) => {
  await loginAs(page, SEED.users.admin);
  await page.getByRole('link', { name: '我的推薦名單' }).click();
  const row = page.locator(`[data-testid="lead-row"][data-assessment-id="${assessmentId}"]`);
  await row.getByRole('button', { name: '刪除聯絡資料' }).click();
  await page.getByRole('button', { name: '確認刪除' }).click();
  await expect(row.getByTestId('lead-contact')).toHaveCount(0);

  const amyContext = await browser.newContext();
  const amyPage = await amyContext.newPage();
  await loginAs(amyPage, SEED.users.amy);
  await amyPage.getByRole('link', { name: '我的推薦名單' }).click();
  const amyRow = amyPage.locator(`[data-testid="lead-row"][data-assessment-id="${assessmentId}"]`);
  await expect(amyRow).toBeVisible();
  await expect(amyRow).toContainText('半導體製程資深工程師');
  await expect(amyPage.getByText(EMAIL)).toHaveCount(0);
  await amyContext.close();
});
