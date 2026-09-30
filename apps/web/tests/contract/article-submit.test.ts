// T057 [US5] POST /api/articles/:id/submit — http-api.md, FR-020, edge case "來源連結失效"
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createArticleSubmitHandler } from '../../src/server/articles-submit';
import { accessTokenFor, resetDynamicTables, SEED, serviceClient } from '../support/db';
import { insertArticle } from '../support/articles';

let amyToken: string;
let benToken: string;
let adminToken: string;

const allOk = vi.fn(async (urls: string[]) => urls.map((url) => ({ url, ok: true })));

function submit(id: string, token: string, checkSources = allOk) {
  const handler = createArticleSubmitHandler({ db: serviceClient(), checkSources });
  return handler(
    new Request(`http://localhost/api/articles/${id}/submit`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    }),
    { id },
  );
}

const statusOf = async (id: string) =>
  (await serviceClient().from('articles').select('status').eq('id', id).single()).data?.status;

beforeAll(async () => {
  amyToken = await accessTokenFor(SEED.users.amy);
  benToken = await accessTokenFor(SEED.users.ben);
  adminToken = await accessTokenFor(SEED.users.admin);
});

beforeEach(() => resetDynamicTables());

describe('POST /api/articles/:id/submit', () => {
  it('author submits a complete article → 200 and in_review', async () => {
    const id = await insertArticle({ slug: 'amy-ok', author: 'amy' });
    const res = await submit(id, amyToken);
    expect(res.status).toBe(200);
    expect(await statusOf(id)).toBe('in_review');
  });

  it('admin may submit any article', async () => {
    const id = await insertArticle({ slug: 'amy-by-admin', author: 'amy' });
    expect((await submit(id, adminToken)).status).toBe(200);
  });

  it('403 for a consultant who is not the author', async () => {
    const id = await insertArticle({ slug: 'amy-not-ben', author: 'amy' });
    const res = await submit(id, benToken);
    expect(res.status).toBe(403);
    expect(await statusOf(id)).toBe('draft');
  });

  it('422 incomplete_article lists the empty sections', async () => {
    const id = await insertArticle({ slug: 'amy-empty', author: 'amy', sections: { analysis_md: '', conclusion_md: '  ' } });
    const res = await submit(id, amyToken);
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe('incomplete_article');
    expect(Object.keys(error.fields).sort()).toEqual(['analysis_md', 'conclusion_md']);
  });

  it('422 no_sources when the article has no sources', async () => {
    const id = await insertArticle({ slug: 'amy-nosrc', author: 'amy', sources: [] });
    const res = await submit(id, amyToken);
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('no_sources');
  });

  it('422 source_unreachable lists failing URLs and keeps the draft', async () => {
    const id = await insertArticle({
      slug: 'amy-dead-link',
      author: 'amy',
      sources: ['https://www.example.com/ok', 'https://www.example.com/dead'],
    });
    const check = vi.fn(async (urls: string[]) => urls.map((url) => ({ url, ok: !url.endsWith('/dead') })));
    const res = await submit(id, amyToken, check);
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe('source_unreachable');
    expect(Object.values(error.fields)).toContain('https://www.example.com/dead');
    expect(await statusOf(id)).toBe('draft');
  });
});
