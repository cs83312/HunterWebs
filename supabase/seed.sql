-- Test & local-dev seed for 001-headhunter-platform.
-- Mirrors the "測試資料約定" in specs/001-headhunter-platform/tasks.md and must stay in sync with
-- packages/core/tests/fixtures/consultants.ts. Column names follow data-model.md.
--
-- Fixed ids (referenced by tests):
--   users         a0000000-0000-0000-0000-00000000000{1 admin, 2 amy, 3 ben}
--   consultants   c0000000-0000-0000-0000-00000000000{1 amy, 2 ben, 3 cathy, 4 david, 5 eva}
--   question sets b0000000-0000-0000-0000-00000000000{0 assessment v0 retired, 1 assessment v1, 2 aptitude v1}
--   questions     b1000000-… (assessment v1), b2000000-… (aptitude v1)

-- ---------------------------------------------------------------------------
-- Lists
-- ---------------------------------------------------------------------------
insert into public.regions (code, name) values
  ('TPE', '台北市'), ('NWT', '新北市'), ('HSZ', '新竹'), ('TXG', '台中市'), ('TNN', '台南市'), ('KHH', '高雄市');

insert into public.specialties (id, code, name, parent_id) values
  ('d0000000-0000-0000-0000-000000000001', 'semi', '半導體', null),
  ('d0000000-0000-0000-0000-000000000002', 'semi.advanced-process', '先進製程', 'd0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000003', 'semi.packaging', '封裝測試', 'd0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000004', 'finance', '金融', null),
  ('d0000000-0000-0000-0000-000000000005', 'finance.banking', '銀行', 'd0000000-0000-0000-0000-000000000004'),
  ('d0000000-0000-0000-0000-000000000006', 'management', '管理', null),
  ('d0000000-0000-0000-0000-000000000007', 'management.executive', '高階管理', 'd0000000-0000-0000-0000-000000000006'),
  ('d0000000-0000-0000-0000-000000000008', 'tech', '科技', null),
  ('d0000000-0000-0000-0000-000000000009', 'tech.software', '軟體', 'd0000000-0000-0000-0000-000000000008');

-- ---------------------------------------------------------------------------
-- Site settings (single row)
-- ---------------------------------------------------------------------------
insert into public.site_settings (
  id, company_line_url, company_line_id, consent_version, consent_text,
  small_cell_threshold, contact_retention_days, usage
) values (
  1, 'https://line.me/R/ti/p/@hunterwebs', '@hunterwebs', '2026-10-01',
  '我同意 HunterWebs 為媒合顧問之目的蒐集並利用我提供的聯絡資料，保存至最後一次互動後 2 年，並可隨時要求查閱或刪除。',
  5, 730, '{"bytes": 0, "warn": false}'::jsonb
);

-- ---------------------------------------------------------------------------
-- Consultants (test roster)
-- ---------------------------------------------------------------------------
insert into public.consultants (
  id, slug, name, photo_path, bio, service_hours, line_url, line_id, career_levels, status, sort_order, sheet_row_hash, synced_at
) values
  ('c0000000-0000-0000-0000-000000000001', 'amy-lin', '林雅婷', null,
   '專注半導體先進製程人才，服務新竹科學園區與台北總部。', '週一至週五 10:00–19:00',
   'https://line.me/R/ti/p/@amy', '@amy', '{senior,executive}', 'active', 1, 'seed', now()),
  ('c0000000-0000-0000-0000-000000000002', 'ben-chen', '陳柏翰', null,
   '銀行與金融業中階到資深職位媒合。', '週一至週五 09:30–18:30',
   'https://line.me/R/ti/p/@ben', '@ben', '{mid,senior}', 'active', 2, 'seed', now()),
  ('c0000000-0000-0000-0000-000000000003', 'cathy-wu', '吳佳穎', null,
   '高階經理人與總經理級職位獵才。', '週一至週六 10:00–20:00',
   'https://lin.ee/cathy01', null, '{executive}', 'active', 3, 'seed', now()),
  ('c0000000-0000-0000-0000-000000000004', 'david-huang', '黃大衛', null,
   '南部半導體封裝測試產業人才。', '週一至週五 09:00–18:00',
   null, null, '{mid,senior}', 'active', 4, 'seed', now()),
  ('c0000000-0000-0000-0000-000000000005', 'eva-lee', '李依婷', null,
   '軟體工程師與新創科技人才。', '週二至週六 11:00–20:00',
   'https://line.me/R/ti/p/@eva', '@eva', '{junior,mid}', 'active', 5, 'seed', now());

insert into public.consultant_specialties (consultant_id, specialty_id)
select c.id, s.id
from (values
  ('amy-lin', 'semi.advanced-process'),
  ('ben-chen', 'finance.banking'),
  ('cathy-wu', 'management.executive'),
  ('david-huang', 'semi.packaging'),
  ('eva-lee', 'tech.software')
) as m(slug, code)
join public.consultants c on c.slug = m.slug
join public.specialties s on s.code = m.code;

insert into public.consultant_regions (consultant_id, region_code)
select c.id, m.region
from (values
  ('amy-lin', 'HSZ'), ('amy-lin', 'TPE'),
  ('ben-chen', 'TPE'),
  ('cathy-wu', 'TPE'), ('cathy-wu', 'TXG'),
  ('david-huang', 'KHH'), ('david-huang', 'TNN'),
  ('eva-lee', 'TPE'), ('eva-lee', 'HSZ')
) as m(slug, region)
join public.consultants c on c.slug = m.slug;

-- ---------------------------------------------------------------------------
-- Staff accounts (password for all: password123)
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
  '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'admin@test.local'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'amy@test.local'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'ben@test.local')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email in ('admin@test.local', 'amy@test.local', 'ben@test.local');

insert into public.staff (user_id, role, consultant_id, can_review_articles) values
  ('a0000000-0000-0000-0000-000000000001', 'admin', null, true),
  ('a0000000-0000-0000-0000-000000000002', 'consultant', 'c0000000-0000-0000-0000-000000000001', false),
  ('a0000000-0000-0000-0000-000000000003', 'consultant', 'c0000000-0000-0000-0000-000000000002', false);

-- ---------------------------------------------------------------------------
-- Matching config (single row) — research.md R6
-- ---------------------------------------------------------------------------
insert into public.matching_config (
  id, w_specialty_exact, w_specialty_parent, w_region, w_level, w_direction, w_competency,
  min_score, max_recommendations, updated_at
) values (1, 50, 25, 25, 15, 10, 0, 40, 3, now());

-- ---------------------------------------------------------------------------
-- Assessment question sets
--   v0 retired (used by the 409 set_retired contract test)
--   v1 published: 4 required questions, maps_to specialty → years → region → direction
--   Level is derived from years: <3 junior, 3–7 mid, 8–14 senior, ≥15 executive.
-- ---------------------------------------------------------------------------
insert into public.question_sets (id, kind, version, status, dimensions, job_mapping) values
  ('b0000000-0000-0000-0000-000000000000', 'assessment', 0, 'retired', null, null),
  ('b0000000-0000-0000-0000-000000000001', 'assessment', 1, 'published', null, null);

insert into public.questions (id, set_id, "order", type, prompt, options, required, maps_to) values
  ('b1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 1, 'specialty',
   '你目前或想投入的專業領域？', '{"source": "specialties"}'::jsonb, true, 'specialty'),
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 2, 'years',
   '你在這個領域的工作年資？', '{"min": 0, "max": 50}'::jsonb, true, 'years'),
  ('b1000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 3, 'region',
   '你期望的工作地區？', '{"source": "regions"}'::jsonb, true, 'region'),
  ('b1000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000001', 4, 'single',
   '你下一步的職涯方向？',
   '{"choices": [{"value": "deepen", "label": "技術深耕"}, {"value": "manage", "label": "轉管理職"}, {"value": "switch", "label": "跨產業"}, {"value": "global", "label": "外商／海外"}]}'::jsonb,
   true, 'direction'),
  ('b1000000-0000-0000-0000-000000000099', 'b0000000-0000-0000-0000-000000000000', 1, 'specialty',
   '（舊版）專業領域', '{"source": "specialties"}'::jsonb, true, 'specialty');

-- ---------------------------------------------------------------------------
-- Aptitude question set v1 (T051) — 12 likert5 items, 4 dimensions, 2 reverse-scored.
--   questions.options: {"reverse": true|false}; questions.maps_to: dimension code
--   dimensions: [{code, name}] ; job_mapping: [{dimensions: [code…], jobs: [title…]}] (≥ 6 rules)
-- ---------------------------------------------------------------------------
insert into public.question_sets (id, kind, version, status, dimensions, job_mapping) values (
  'b0000000-0000-0000-0000-000000000002', 'aptitude', 1, 'published',
  '[{"code":"analytical","name":"分析思考"},{"code":"people","name":"人際協作"},{"code":"execution","name":"執行推進"},{"code":"innovation","name":"創新探索"}]'::jsonb,
  '[{"dimensions":["analytical"],"jobs":["資料分析師","製程整合工程師","財務分析師"]},
    {"dimensions":["people"],"jobs":["業務經理","人資夥伴","客戶成功經理"]},
    {"dimensions":["execution"],"jobs":["專案經理","生產管理","營運主管"]},
    {"dimensions":["innovation"],"jobs":["產品經理","研發工程師","新事業開發"]},
    {"dimensions":["analytical","innovation"],"jobs":["研發工程師","資料科學家"]},
    {"dimensions":["people","execution"],"jobs":["營運主管","團隊主管"]}]'::jsonb
);

insert into public.questions (id, set_id, "order", type, prompt, options, required, maps_to)
select
  ('b2000000-0000-0000-0000-0000000000' || lpad(q.n::text, 2, '0'))::uuid,
  'b0000000-0000-0000-0000-000000000002', q.n, 'likert5', q.prompt,
  jsonb_build_object('reverse', q.reverse), true, q.dim
from (values
  (1,  '我喜歡把複雜問題拆解成小步驟分析。',        'analytical', false),
  (2,  '做決定前，我會先找數據佐證。',              'analytical', false),
  (3,  '我通常憑直覺做決定，不太看數據。',          'analytical', true),
  (4,  '我享受和不同部門的人合作。',                'people',     false),
  (5,  '別人常找我協調意見不同的狀況。',            'people',     false),
  (6,  '我比較喜歡獨自完成工作，不喜歡與人協作。',  'people',     true),
  (7,  '我會為任務訂出清楚的時程並準時完成。',      'execution',  false),
  (8,  '面對多項任務時，我能排出優先順序。',        'execution',  false),
  (9,  '我在壓力下仍能推進進度。',                  'execution',  false),
  (10, '我喜歡嘗試還沒有人做過的方法。',            'innovation', false),
  (11, '我會主動關注新技術與產業趨勢。',            'innovation', false),
  (12, '我常提出改善現有流程的新點子。',            'innovation', false)
) as q(n, prompt, dim, reverse);

-- ---------------------------------------------------------------------------
-- Competency database demo data (T067) — structure only this phase (FR-031)
-- ---------------------------------------------------------------------------
insert into public.occupations_tw (code, name, level, parent_code, source_version) values
  ('21',   '科學及工程專業人員', 2, null, '職業標準分類第7次修正'),
  ('215',  '電力、電子及電信工程專業人員', 3, '21', '職業標準分類第7次修正'),
  ('2152', '電子工程師', 4, '215', '職業標準分類第7次修正'),
  ('2153', '電信工程師', 4, '215', '職業標準分類第7次修正'),
  ('25',   '資訊及通訊專業人員', 2, null, '職業標準分類第7次修正'),
  ('251',  '軟體及應用程式開發人員及分析師', 3, '25', '職業標準分類第7次修正'),
  ('2512', '軟體開發人員', 4, '251', '職業標準分類第7次修正'),
  ('2519', '其他軟體及應用程式開發人員及分析師', 4, '251', '職業標準分類第7次修正');

insert into public.onet_occupations (soc_code, title, title_zh, onet_version) values
  ('17-2072.00', 'Electronics Engineers, Except Computer', '電子工程師（電腦除外）', '29.0'),
  ('15-2051.00', 'Data Scientists', '資料科學家', '29.0'),
  ('13-2051.00', 'Financial and Investment Analysts', '財務與投資分析師', '29.0'),
  ('15-1252.00', 'Software Developers', '軟體開發人員', '29.0'),
  ('17-2071.00', 'Electrical Engineers', '電機工程師', '29.0');

insert into public.placement_cases (id, industry, job_title, level, key_skills, success_factors, year) values
  ('f1000000-0000-0000-0000-000000000001', '半導體', '製程整合工程師', 'senior',
   '{製程整合,良率提升,跨部門溝通}', '具 12 吋廠量產經驗，能主導跨部門良率專案', 2025);

insert into public.competency_profiles (id, job_title, tw_code, onet_soc, specialty_id, status) values
  ('f0000000-0000-0000-0000-000000000001', '半導體製程整合工程師', '2152', '17-2072.00',
   'd0000000-0000-0000-0000-000000000002', 'confirmed');

insert into public.profile_items (profile_id, kind, name, weight, source, source_ref) values
  ('f0000000-0000-0000-0000-000000000001', 'skill', '電子元件與製程知識', 0.3, 'tw', '2152'),
  ('f0000000-0000-0000-0000-000000000001', 'skill', 'Complex Problem Solving', 0.25, 'onet', '17-2072.00:2.B.2.i'),
  ('f0000000-0000-0000-0000-000000000001', 'trait', '跨部門溝通', 0.2, 'case', 'f1000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000001', 'indicator', '良率改善幅度', 0.25, 'case', 'f1000000-0000-0000-0000-000000000001');

-- FR-031: at least 5 complete demo profiles (semiconductor / tech). Profile 001 above is used by the tests.
insert into public.placement_cases (id, industry, job_title, level, key_skills, success_factors, year) values
  ('f1000000-0000-0000-0000-000000000002', '軟體', '後端工程師', 'mid',
   '{雲端架構,API 設計,程式碼審查}', '主導微服務拆分並把部署時間縮短一半', 2025),
  ('f1000000-0000-0000-0000-000000000003', '半導體', '封裝製程工程師', 'senior',
   '{先進封裝,失效分析,供應商管理}', '導入扇出型封裝並改善熱阻，量產良率穩定', 2024);

insert into public.competency_profiles (id, job_title, tw_code, onet_soc, specialty_id, status) values
  ('f0000000-0000-0000-0000-000000000002', '半導體封裝測試工程師', '2152', '17-2072.00',
   'd0000000-0000-0000-0000-000000000003', 'confirmed'),
  ('f0000000-0000-0000-0000-000000000003', '軟體工程師', '2512', '15-1252.00',
   'd0000000-0000-0000-0000-000000000009', 'confirmed'),
  ('f0000000-0000-0000-0000-000000000004', '資料科學家', '2519', '15-2051.00',
   'd0000000-0000-0000-0000-000000000009', 'confirmed'),
  ('f0000000-0000-0000-0000-000000000005', '通訊系統工程師', '2153', '17-2071.00',
   'd0000000-0000-0000-0000-000000000008', 'confirmed');

insert into public.profile_items (profile_id, kind, name, weight, source, source_ref) values
  ('f0000000-0000-0000-0000-000000000002', 'skill', '封裝製程與材料知識', 0.3, 'tw', '2152'),
  ('f0000000-0000-0000-0000-000000000002', 'skill', 'Quality Control Analysis', 0.25, 'onet', '17-2072.00:2.B.3.m'),
  ('f0000000-0000-0000-0000-000000000002', 'trait', '供應商協調', 0.2, 'case', 'f1000000-0000-0000-0000-000000000003'),
  ('f0000000-0000-0000-0000-000000000002', 'indicator', '封裝良率與熱阻改善', 0.25, 'case', 'f1000000-0000-0000-0000-000000000003'),
  ('f0000000-0000-0000-0000-000000000003', 'skill', '軟體設計與開發', 0.35, 'tw', '2512'),
  ('f0000000-0000-0000-0000-000000000003', 'skill', 'Programming', 0.25, 'onet', '15-1252.00:2.B.3.e'),
  ('f0000000-0000-0000-0000-000000000003', 'trait', '程式碼審查與團隊協作', 0.15, 'case', 'f1000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000003', 'indicator', '部署頻率與服務穩定度', 0.25, 'case', 'f1000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000004', 'skill', '資料分析與建模', 0.35, 'tw', '2519'),
  ('f0000000-0000-0000-0000-000000000004', 'skill', 'Mathematics', 0.3, 'onet', '15-2051.00:2.A.1.e'),
  ('f0000000-0000-0000-0000-000000000004', 'trait', 'Analytical Thinking', 0.15, 'onet', '15-2051.00:1.D.1.a'),
  ('f0000000-0000-0000-0000-000000000004', 'indicator', '模型上線後的業務指標改善', 0.2, 'tw', '2519'),
  ('f0000000-0000-0000-0000-000000000005', 'skill', '通訊系統設計', 0.35, 'tw', '2153'),
  ('f0000000-0000-0000-0000-000000000005', 'skill', 'Systems Analysis', 0.25, 'onet', '17-2071.00:2.B.4.g'),
  ('f0000000-0000-0000-0000-000000000005', 'trait', 'Attention to Detail', 0.15, 'onet', '17-2071.00:1.D.5.a'),
  ('f0000000-0000-0000-0000-000000000005', 'indicator', '系統可用率與訊號品質', 0.25, 'tw', '2153');

insert into public.ai_suggestions (id, target, payload, model, status) values
  ('f2000000-0000-0000-0000-000000000001', 'profile_item',
   '{"profile_id":"f0000000-0000-0000-0000-000000000001","kind":"skill","name":"統計製程管制（SPC）","weight":0.1,"source":"onet","source_ref":"17-2072.00"}'::jsonb,
   'claude-sonnet-5', 'pending');
