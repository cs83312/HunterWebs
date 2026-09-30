// Minimal Google Sheets client: read a range, write cells, replace a tab (exports, sheet-sync).
import { getAccessToken, type ServiceAccount } from './auth';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const API = 'https://sheets.googleapis.com/v4/spreadsheets';

export type Cell = string | number | boolean | null;

export interface SheetsClient {
  readRange(range: string): Promise<string[][]>;
  writeRange(range: string, rows: Cell[][]): Promise<void>;
  /** Creates the tab if needed, clears it, writes rows; returns a link to the tab. */
  writeTab(tab: string, rows: Cell[][]): Promise<{ sheetUrl: string }>;
}

export function createSheetsClient(sa: ServiceAccount, spreadsheetId: string, fetcher: typeof fetch = fetch): SheetsClient {
  let token: { value: string; exp: number } | null = null;

  async function call(path: string, init: RequestInit = {}) {
    if (!token || token.exp < Date.now()) {
      token = { value: await getAccessToken(sa, [SCOPE], fetcher), exp: Date.now() + 50 * 60_000 };
    }
    const res = await fetcher(`${API}/${spreadsheetId}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token.value}`, 'content-type': 'application/json', ...init.headers },
    });
    if (!res.ok) throw new Error(`google sheets ${path.split('?')[0]}: HTTP ${res.status}`);
    return res.json() as Promise<Record<string, unknown>>;
  }

  const range = (r: string) => encodeURIComponent(r);

  return {
    async readRange(r) {
      const data = await call(`/values/${range(r)}?valueRenderOption=FORMATTED_VALUE`);
      return ((data.values as string[][] | undefined) ?? []).map((row) => row.map((c) => String(c ?? '')));
    },

    async writeRange(r, rows) {
      await call(`/values/${range(r)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: rows }) });
    },

    async writeTab(tab, rows) {
      const meta = await call('?fields=sheets.properties');
      const sheets = (meta.sheets as { properties: { sheetId: number; title: string } }[] | undefined) ?? [];
      let sheetId = sheets.find((s) => s.properties.title === tab)?.properties.sheetId;
      if (sheetId === undefined) {
        const res = await call(':batchUpdate', {
          method: 'POST',
          body: JSON.stringify({ requests: [{ addSheet: { properties: { title: tab } } }] }),
        });
        sheetId = (res.replies as { addSheet: { properties: { sheetId: number } } }[])[0].addSheet.properties.sheetId;
      }
      await call(`/values/${range(`'${tab}'`)}:clear`, { method: 'POST', body: '{}' });
      await call(`/values/${range(`'${tab}'!A1`)}?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      });
      return { sheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=${sheetId}` };
    },
  };
}
