// `npm run dev` with Worker secrets: the Cloudflare dev runtime reads apps/web/.dev.vars, so copy
// .dev.vars.local there while the dev server runs and remove it on exit (the build also strips it from dist/).
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, rmSync } from 'node:fs';

const source = '.dev.vars.local';
const target = '.dev.vars';
const cleanup = () => rmSync(target, { force: true });

if (existsSync(source)) copyFileSync(source, target);
else console.warn(`[dev] ${source} not found: /api/* will not reach Supabase (see .env.test.example)`);

const child = spawn('npx', ['astro', 'dev', ...process.argv.slice(2)], { stdio: 'inherit', shell: true });
const stop = () => {
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else child.kill('SIGTERM');
};
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, stop);
child.on('exit', (code) => {
  cleanup();
  process.exit(code ?? 0);
});
process.on('exit', cleanup);
