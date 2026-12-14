// Local / CI preview on the Cloudflare runtime, served at http://localhost:4321 through a small proxy.
// - Worker secrets: .dev.vars.local is copied into dist/server/.dev.vars only while a preview runs and is
//   removed on exit, so secrets never stay in the build output (constitution: 金鑰, T076).
// - The Workers preview reads its asset list at startup. When dist/ is rebuilt (the @slow e2e specs do
//   this), the proxy holds new requests, starts a fresh preview, then switches to it — no refused connections
//   and no stale pages.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, rmSync, watch } from 'node:fs';
import http from 'node:http';

// PREVIEW_PORT lets e2e run beside a dev server that already holds 4321.
const PUBLIC_PORT = Number(process.env.PREVIEW_PORT ?? 4321);
const INTERNAL_PORTS = [4331, 4332];
const source = '.dev.vars.local';
const target = 'dist/server/.dev.vars';

let current = null; // { port, child }
let slot = 0;
let pending = null; // Promise while a rebuild/restart is in progress
let releasePending = null;

function copySecrets() {
  if (existsSync(source) && existsSync('dist/server')) copyFileSync(source, target);
  else console.warn(`[preview] ${source} not found: /api/* will not reach Supabase (see .env.test.example)`);
}

const cleanup = () => rmSync(target, { force: true });

function killTree(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.once('exit', () => resolve());
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else child.kill('SIGTERM');
  });
}

async function waitReady(port, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await new Promise((resolve) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, (res) => {
        res.resume();
        resolve(res.statusCode !== undefined);
      });
      req.on('error', () => resolve(false));
      req.setTimeout(2000, () => req.destroy());
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview on ${port} did not start`);
}

async function startPreview() {
  const port = INTERNAL_PORTS[slot];
  slot = 1 - slot;
  copySecrets();
  const child = spawn('npx', ['astro', 'preview', '--port', String(port), '--host', '127.0.0.1'], {
    stdio: 'inherit',
    shell: true,
  });
  await waitReady(port);
  const previous = current;
  current = { port, child };
  if (previous) await killTree(previous.child);
  copySecrets(); // the old process may have been the last to touch the file
}

function proxy(req, res) {
  const forward = () => {
    const upstream = http.request(
      { host: '127.0.0.1', port: current.port, path: req.url, method: req.method, headers: req.headers },
      (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers);
        up.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  };
  if (pending || !current) (pending ?? Promise.resolve()).then(forward);
  else forward();
}

// Any change under dist/ means a build is running: hold requests until the build has been quiet for a while
// and a fresh preview is up. Writes during the restart (a build with pauses, e.g. while fetching data)
// trigger another restart before requests are released.
const QUIET_MS = 3000;
let lastWrite = 0;
let restarting = false;

async function restartWhenQuiet() {
  if (restarting) return;
  restarting = true;
  try {
    for (;;) {
      while (Date.now() - lastWrite < QUIET_MS) await new Promise((r) => setTimeout(r, 250));
      const startedAt = Date.now();
      if (existsSync('dist/server/entry.mjs')) {
        try {
          await startPreview();
          console.log('[preview] restarted on the new build');
        } catch (e) {
          console.error(String(e));
        }
      }
      if (lastWrite < startedAt) break; // nothing changed while restarting
    }
  } finally {
    restarting = false;
    const release = releasePending;
    pending = null;
    release?.();
  }
}

watch('dist', { recursive: true }, (_event, file) => {
  if (file && String(file).replace(/\\/g, '/').endsWith('.dev.vars')) return;
  lastWrite = Date.now();
  if (!pending) {
    pending = new Promise((resolve) => (releasePending = resolve));
    console.log('[preview] rebuild detected; holding requests');
  }
  void restartWhenQuiet();
});

async function shutdown() {
  if (current) await killTree(current.child);
  cleanup();
  process.exit(0);
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, shutdown);
process.on('exit', cleanup);

pending = new Promise((resolve) => (releasePending = resolve));
startPreview()
  .then(() => {
    const release = releasePending;
    pending = null;
    release?.();
    http.createServer(proxy).listen(PUBLIC_PORT, () => console.log(`[preview] http://localhost:${PUBLIC_PORT}/`));
  })
  .catch((e) => {
    console.error(String(e));
    process.exit(1);
  });
