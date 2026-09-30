// Test roster — must stay identical to supabase/seed.sql (see tasks.md "測試資料約定").
import type { ConsultantForMatch, SpecialtyTree } from '../../matching/index';

export const testConsultants: ConsultantForMatch[] = [
  {
    slug: 'amy-lin',
    name: '林雅婷',
    specialties: ['semi.advanced-process'],
    regions: ['HSZ', 'TPE'],
    careerLevels: ['senior', 'executive'],
    lineUrl: 'https://line.me/R/ti/p/@amy',
    lineId: '@amy',
    status: 'active',
    sortOrder: 1,
  },
  {
    slug: 'ben-chen',
    name: '陳柏翰',
    specialties: ['finance.banking'],
    regions: ['TPE'],
    careerLevels: ['mid', 'senior'],
    lineUrl: 'https://line.me/R/ti/p/@ben',
    lineId: '@ben',
    status: 'active',
    sortOrder: 2,
  },
  {
    slug: 'cathy-wu',
    name: '吳佳穎',
    specialties: ['management.executive'],
    regions: ['TPE', 'TXG'],
    careerLevels: ['executive'],
    lineUrl: 'https://lin.ee/cathy01',
    lineId: null,
    status: 'active',
    sortOrder: 3,
  },
  {
    slug: 'david-huang',
    name: '黃大衛',
    specialties: ['semi.packaging'],
    regions: ['KHH', 'TNN'],
    careerLevels: ['mid', 'senior'],
    lineUrl: null,
    lineId: null,
    status: 'active',
    sortOrder: 4,
  },
  {
    slug: 'eva-lee',
    name: '李依婷',
    specialties: ['tech.software'],
    regions: ['TPE', 'HSZ'],
    careerLevels: ['junior', 'mid'],
    lineUrl: 'https://line.me/R/ti/p/@eva',
    lineId: '@eva',
    status: 'active',
    sortOrder: 5,
  },
];

export const testLists = {
  specialties: [
    'semi',
    'semi.advanced-process',
    'semi.packaging',
    'finance',
    'finance.banking',
    'management',
    'management.executive',
    'tech',
    'tech.software',
  ],
  regions: ['TPE', 'NWT', 'HSZ', 'TXG', 'TNN', 'KHH'],
};

/** code → { name, parent } — mirrors public.specialties in seed.sql. */
export const testSpecialtyTree: SpecialtyTree = {
  semi: { name: '半導體', parent: null },
  'semi.advanced-process': { name: '先進製程', parent: 'semi' },
  'semi.packaging': { name: '封裝測試', parent: 'semi' },
  finance: { name: '金融', parent: null },
  'finance.banking': { name: '銀行', parent: 'finance' },
  management: { name: '管理', parent: null },
  'management.executive': { name: '高階管理', parent: 'management' },
  tech: { name: '科技', parent: null },
  'tech.software': { name: '軟體', parent: 'tech' },
};

/** code → display name — mirrors public.regions in seed.sql. */
export const testRegionNames: Record<string, string> = {
  TPE: '台北市',
  NWT: '新北市',
  HSZ: '新竹',
  TXG: '台中市',
  TNN: '台南市',
  KHH: '高雄市',
};

/** Mirrors public.matching_config in seed.sql. */
export const testMatchingConfig = {
  wSpecialtyExact: 50,
  wSpecialtyParent: 25,
  wRegion: 25,
  wLevel: 15,
  wDirection: 10,
  wCompetency: 0,
  minScore: 40,
  maxRecommendations: 3,
};
