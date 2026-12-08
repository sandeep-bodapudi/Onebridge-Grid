/**
 * Starts what customers will actually run and fails if it does not come up:
 *   1. the production API runner (scripts/prod-api.mjs) with every service, against a throwaway MongoDB;
 *   2. `next start` for the admin app and the public site.
 *
 * Build first: packages, every service, web-app and web-public. Settings are generated for this run
 * only; no real provider is contacted and none of the runner's start-up checks is relaxed.
 *
 * Run: pnpm check:start
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = path.join(rootDir, '.tmp', 'check-start');
const SERVICE_PORTS = Array.from({ length: 15 }, (_, i) => 4001 + i);
const API_PORT = 8180;
const APPS = [
  { name: 'web-app', port: 3180, page: '/login' },
  { name: 'web-public', port: 3181, page: '/search' },
];

const children = [];
let mongo = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves true when nothing is listening: otherwise we would be checking someone else's server. */
const isFree = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => resolve(true));
  });

function start(name, args, options) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const record = { name, child, output: '' };
  const keep = (chunk) => {
    record.output = (record.output + chunk).slice(-4000);
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  children.push(record);
  return record;
}

/** Polls a URL until `accept` is happy, the process dies, or the time runs out. */
async function waitFor(record, url, accept, seconds = 90) {
  let last = 'no answer';
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) {
    if (record.child.exitCode !== null) throw new Error(`${record.name} stopped with exit code ${record.child.exitCode}`);
    try {
      const res = await fetch(url, { signal: globalThis.AbortSignal.timeout(20_000) });
      const result = await accept(res);
      if (result.ok) return result.value;
      last = result.value;
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`${record.name} was not healthy after ${seconds} seconds. Last answer: ${last}`);
}

async function checkApi() {
  fs.mkdirSync(path.join(tmpDir, 'media'), { recursive: true });
  process.env.MONGOMS_DOWNLOAD_DIR ||= path.join(rootDir, '.tmp', 'mongodb-binaries');
  process.env.MONGOMS_VERSION ||= '7.0.14';
  const { MongoMemoryReplSet } = createRequire(path.join(rootDir, 'package.json'))('mongodb-memory-server');
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ launchTimeout: 60_000 }] });

  const secret = () => randomBytes(48).toString('hex');
  const appUrl = `http://localhost:${APPS[0].port}`;
  const api = start('production API', [path.join(rootDir, 'scripts', 'prod-api.mjs')], {
    cwd: rootDir,
    // A clean environment, so nothing from this machine's shell or .env decides the result.
    env: {
      PATH: process.env.PATH ?? '',
      SystemRoot: process.env.SystemRoot ?? '',
      PORT: String(API_PORT),
      MONGODB_URI: mongo.getUri('onebridge_check'),
      AUTH_METHODS: 'email',
      APP_URL: appUrl,
      WEB_PUBLIC_URL: `http://localhost:${APPS[1].port}`,
      JWT_SECRET: secret(),
      INTERNAL_SERVICE_KEY: secret(),
      ENCRYPTION_KEY: randomBytes(32).toString('hex'),
      REVALIDATION_SIGNING_SECRET: secret(),
      MEDIA_DIR: path.join(tmpDir, 'media'),
      SMTP_HOST: '127.0.0.1',
      EMAIL_FROM: 'OneBridge check <no-reply@example.com>',
      // Payments refuses to start in production without Razorpay settings. These are made up: the
      // client sends nothing until a checkout, and this check never starts one.
      RAZORPAY_KEY_ID: 'rzp_test_startcheck',
      RAZORPAY_KEY_SECRET: secret(),
      RAZORPAY_WEBHOOK_SECRET: secret(),
    },
  });

  const services = await waitFor(api, `http://127.0.0.1:${API_PORT}/healthz`, async (res) => {
    const body = await res.json();
    const all = Object.values(body.services ?? {});
    const ok = res.status === 200 && all.length > 0 && all.every((state) => state === 'ok');
    return { ok, value: ok ? body.services : JSON.stringify(body) };
  });
  for (const [name, state] of Object.entries(services)) console.log(`  ${name.padEnd(14)} ${state}`);
}

async function checkApp({ name, port, page }) {
  const appDir = path.join(rootDir, 'apps', name);
  const nextBin = createRequire(path.join(appDir, 'package.json')).resolve('next/dist/bin/next');
  const app = start(name, [nextBin, 'start', '-p', String(port)], {
    cwd: appDir,
    env: { ...process.env, NODE_ENV: 'production' },
  });
  await waitFor(app, `http://127.0.0.1:${port}${page}`, async (res) => ({ ok: res.status === 200, value: res.status }));
  console.log(`  ${name.padEnd(14)} ${page} answered 200`);
}

async function stopAll() {
  // Wait for each process to end before the database goes, so shutdown stays quiet.
  await Promise.all(
    children
      .filter(({ child }) => child.exitCode === null && child.signalCode === null)
      .map(({ child }) => {
        const ended = new Promise((resolve) => child.once('exit', resolve));
        child.kill();
        return Promise.race([ended, sleep(10_000)]);
      })
  );
  if (mongo) await mongo.stop().catch(() => undefined);
}

try {
  const ports = [...SERVICE_PORTS, API_PORT, ...APPS.map((a) => a.port)];
  const busy = [];
  for (const port of ports) if (!(await isFree(port))) busy.push(port);
  if (busy.length) throw new Error(`Ports already in use: ${busy.join(', ')}. Stop what is using them and run again.`);

  console.log('Starting the production API');
  await checkApi();
  console.log('Starting the web apps');
  for (const app of APPS) await checkApp(app);
  console.log('Start check passed');
} catch (err) {
  console.error(`Start check FAILED: ${err instanceof Error ? err.message : String(err)}`);
  for (const { name, output } of children) if (output) console.error(`\n--- last output of ${name} ---\n${output}`);
  process.exitCode = 1;
} finally {
  await stopAll();
  // Child pipes and the database driver can keep the event loop open.
  process.exit(process.exitCode ?? 0);
}
