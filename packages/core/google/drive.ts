// Minimal Google Drive client: download a shared file, upload a backup, prune old backups.
import { getAccessToken, type ServiceAccount } from './auth';

const SCOPE = 'https://www.googleapis.com/auth/drive';

/** File id from a Drive share link (…/file/d/<id>/view or …?id=<id>), or null for other URLs. */
export function driveFileId(url: string): string | null {
  return /\/file\/d\/([\w-]+)/.exec(url)?.[1] ?? /[?&]id=([\w-]+)/.exec(url)?.[1] ?? null;
}

export function createDriveClient(sa: ServiceAccount, fetcher: typeof fetch = fetch) {
  let token: { value: string; exp: number } | null = null;
  async function auth() {
    if (!token || token.exp < Date.now()) {
      token = { value: await getAccessToken(sa, [SCOPE], fetcher), exp: Date.now() + 50 * 60_000 };
    }
    return { authorization: `Bearer ${token.value}` };
  }

  return {
    async download(fileId: string): Promise<{ bytes: ArrayBuffer; contentType: string }> {
      const res = await fetcher(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, { headers: await auth() });
      if (!res.ok) throw new Error(`drive download: HTTP ${res.status}`);
      return { bytes: await res.arrayBuffer(), contentType: res.headers.get('content-type') ?? 'application/octet-stream' };
    },

    async upload(folderId: string, name: string, body: Uint8Array | string, contentType: string): Promise<string> {
      const boundary = `hw${crypto.randomUUID()}`;
      const meta = JSON.stringify({ name, parents: [folderId] });
      const head = `--${boundary}\r\ncontent-type: application/json\r\n\r\n${meta}\r\n--${boundary}\r\ncontent-type: ${contentType}\r\n\r\n`;
      const tail = `\r\n--${boundary}--`;
      const enc = new TextEncoder();
      const data = typeof body === 'string' ? enc.encode(body) : body;
      const payload = new Uint8Array([...enc.encode(head), ...data, ...enc.encode(tail)]);
      const res = await fetcher('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true', {
        method: 'POST',
        headers: { ...(await auth()), 'content-type': `multipart/related; boundary=${boundary}` },
        body: payload,
      });
      if (!res.ok) throw new Error(`drive upload: HTTP ${res.status}`);
      return ((await res.json()) as { id: string }).id;
    },

    /** Keeps the newest `keep` files whose name starts with `prefix`; deletes the rest. */
    async prune(folderId: string, prefix: string, keep: number): Promise<number> {
      const q = encodeURIComponent(`'${folderId}' in parents and name contains '${prefix}' and trashed = false`);
      const res = await fetcher(
        `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&pageSize=200&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
        { headers: await auth() },
      );
      if (!res.ok) throw new Error(`drive list: HTTP ${res.status}`);
      const files = ((await res.json()) as { files: { id: string }[] }).files;
      const old = files.slice(keep);
      for (const f of old) {
        await fetcher(`https://www.googleapis.com/drive/v3/files/${f.id}?supportsAllDrives=true`, {
          method: 'DELETE',
          headers: await auth(),
        });
      }
      return old.length;
    },
  };
}
