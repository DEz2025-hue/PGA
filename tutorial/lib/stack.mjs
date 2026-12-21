// Starts a throwaway copy of PGA for recording: the API with its in-memory store, and the web app.
// It never touches a real database or sends real email.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { REPO_DIR, TUTORIAL_DIR } from './data.mjs';

export const API_PORT = 4100;
export const WEB_PORT = 3100;
export const API_URL = `http://localhost:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

// Anything that could point the recording at a real database or a real email/SMS provider.
const STRIP = /^(DATABASE_URL|DATABASE_URL_POOLED|TEST_DATABASE_URL|REDIS_URL|PORT|EMAIL_.*|SMTP_.*|AT_.*|SMS_WEBHOOK_.*|VERCEL.*)$/i;

function cleanEnv(extra) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!STRIP.test(k)) env[k] = v;
  return { ...env, ...extra };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function reachable(url) {
  try { await fetch(url, { signal: AbortSignal.timeout(2000) }); return true; } catch { return false; }
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

export async function startStack({ logDir, log = console.log }) {
  mkdirSync(logDir, { recursive: true });
  for (const [name, url] of [['API', API_URL], ['web', WEB_URL]]) {
    if (await reachable(url)) throw new Error(`Port for the ${name} (${url}) is already in use. Stop whatever is running there and try again.`);
  }

  log('Building the API…');
  const build = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build', '-w', '@pga/api'], { cwd: REPO_DIR, stdio: 'inherit', shell: process.platform === 'win32' });
  if (build.status !== 0) throw new Error('The API build failed.');

  // The API reads .env files relative to its working folder ('.env.local', '../../.env.local', ...).
  // Running it from an empty folder means the repo's .env.local (and its real database) is never loaded.
  const apiCwd = path.join(TUTORIAL_DIR, '.runtime', 'api', 'cwd');
  mkdirSync(apiCwd, { recursive: true });
  for (const f of ['.env.local', '.env']) {
    for (const dir of [apiCwd, path.resolve(apiCwd, '..', '..')]) {
      if (existsSync(path.join(dir, f))) throw new Error(`Unexpected ${path.join(dir, f)} - remove it so the recording can't pick up real settings.`);
    }
  }

  const apiLog = createWriteStream(path.join(logDir, 'api.log'));
  let apiOut = '';
  const api = spawn(process.execPath, [path.join(REPO_DIR, 'apps', 'api', 'dist', 'main.js')], {
    cwd: apiCwd,
    env: cleanEnv({
      NODE_ENV: 'development',
      API_PORT: String(API_PORT),
      WEB_ORIGIN: WEB_URL,
      CORS_ORIGINS: WEB_URL,
      TZ: 'UTC',
      VOTER_LINK_SECRET: randomBytes(24).toString('hex'),
      FRAUD_HASH_SALT: randomBytes(24).toString('hex'),
    }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const onApi = (b) => { apiOut += b.toString(); apiLog.write(b); };
  api.stdout.on('data', onApi);
  api.stderr.on('data', onApi);

  log('Starting the API (in-memory store)…');
  for (let i = 0; i < 120 && !apiOut.includes('"api.started"'); i++) {
    if (api.exitCode !== null) throw new Error(`The API stopped while starting. See ${path.join(logDir, 'api.log')}`);
    await sleep(500);
  }
  const storeLine = apiOut.split('\n').find((l) => l.includes('"store.selected"')) ?? '';
  if (!storeLine.includes('"memory"')) {
    killTree(api);
    throw new Error(`Refusing to record: the API did not confirm the in-memory store. Log line: ${storeLine || '(none)'}`);
  }
  if (!apiOut.includes('"api.started"')) { killTree(api); throw new Error('The API did not start in time.'); }

  log('Starting the web app…');
  const require = createRequire(path.join(REPO_DIR, 'apps', 'web', 'package.json'));
  const nextBin = require.resolve('next/dist/bin/next');
  const webLog = createWriteStream(path.join(logDir, 'web.log'));
  const web = spawn(process.execPath, [nextBin, 'dev', '-p', String(WEB_PORT)], {
    cwd: path.join(REPO_DIR, 'apps', 'web'),
    env: cleanEnv({ NODE_ENV: 'development', NEXT_PUBLIC_API_URL: API_URL, NEXT_TELEMETRY_DISABLED: '1' }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  web.stdout.on('data', (b) => webLog.write(b));
  web.stderr.on('data', (b) => webLog.write(b));

  const stop = () => { killTree(web); killTree(api); };
  try {
    for (let i = 0; i < 240 && !(await reachable(WEB_URL)); i++) {
      if (web.exitCode !== null) throw new Error(`The web app stopped while starting. See ${path.join(logDir, 'web.log')}`);
      await sleep(500);
    }
    // Compile every page once now, so the videos never show a dev-server compile pause.
    log('Warming up pages…');
    for (const p of ['/', '/login', '/platform', '/admin', '/vote', '/help']) {
      await fetch(WEB_URL + p, { signal: AbortSignal.timeout(180_000) }).catch(() => undefined);
    }
  } catch (err) { stop(); throw err; }

  return { stop };
}

/** Creates only the platform administrator, through the API's first-run window. Everything else is made on camera. */
export async function seedPlatformAdmin({ platformOrg, admin }) {
  const post = async (p, body) => {
    const res = await fetch(API_URL + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Seeding ${p} failed (${res.status}): ${JSON.stringify(data)}`);
    return data;
  };
  const o = await post('/organizations', { name: platformOrg.name, slug: platformOrg.slug });
  const u = await post('/users', { organizationId: null, email: admin.email, displayName: admin.displayName, password: admin.password });
  await post('/roles', { organizationId: o.id, userId: u.id, role: 'platform_admin' });
}

/** Public list of an organization's elections that voters can see. */
export async function publicElections(slug) {
  const res = await fetch(`${API_URL}/organizations/${encodeURIComponent(slug)}/elections`);
  if (!res.ok) throw new Error(`Checking the election failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
