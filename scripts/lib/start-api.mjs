/**
 * Starts the production API runner (scripts/prod-api.mjs) against a throwaway MongoDB, with secrets
 * generated for this run. Used by scripts/check-start.mjs and tests/security. Build first.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SERVICE_PORTS = Array.from({ length: 15 }, (_, i) => 4001 + i);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

export async function assertPortsFree(ports) {
  const busy = [];
  for (const port of ports) if (!(await isFree(port))) busy.push(port);
  if (busy.length) throw new Error(`Ports already in use: ${busy.join(', ')}. Stop what is using them and run again.`);
}

/** A child Node process whose recent output is kept for error messages. */
export function startNode(name, args, options) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const record = { name, child, output: '' };
  const keep = (chunk) => {
    record.output = (record.output + chunk).slice(-4000);
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  return record;
}

/** Waits for the process to end, so nothing is still talking to the database when it stops. */
export async function stopNode({ child }) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const ended = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await Promise.race([ended, sleep(10_000)]);
}

/** Polls a URL until `accept` is happy, the process dies, or the time runs out. */
export async function waitFor(record, url, accept, seconds = 90) {
  let last = 'no answer';
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) {
    if (record.child.exitCode !== null) {
      throw new Error(`${record.name} stopped with exit code ${record.child.exitCode}\n${record.output}`);
    }
    try {
      const res = await fetch(url, { signal: globalThis.AbortSignal.timeout(20_000) });
      const result = await accept(res);
      if (result.ok) return result.value;
      last = result.value;
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`${record.name} was not healthy after ${seconds} seconds. Last answer: ${last}\n${record.output}`);
}

export async function startProductionApi({ port, appUrl, webPublicUrl }) {
  await assertPortsFree([...SERVICE_PORTS, port]);

  const mediaDir = path.join(rootDir, '.tmp', 'check-start', 'media');
  fs.mkdirSync(mediaDir, { recursive: true });
  process.env.MONGOMS_DOWNLOAD_DIR ||= path.join(rootDir, '.tmp', 'mongodb-binaries');
  process.env.MONGOMS_VERSION ||= '7.0.14';
  const { MongoMemoryReplSet } = createRequire(path.join(rootDir, 'package.json'))('mongodb-memory-server');
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ launchTimeout: 60_000 }] });

  const secret = () => randomBytes(48).toString('hex');
  // A clean environment, so nothing from this machine's shell or .env decides the result.
  const env = {
    PATH: process.env.PATH ?? '',
    SystemRoot: process.env.SystemRoot ?? '',
    PORT: String(port),
    MONGODB_URI: mongo.getUri('onebridge_check'),
    AUTH_METHODS: 'email',
    APP_URL: appUrl,
    WEB_PUBLIC_URL: webPublicUrl,
    JWT_SECRET: secret(),
    INTERNAL_SERVICE_KEY: secret(),
    ENCRYPTION_KEY: randomBytes(32).toString('hex'),
    REVALIDATION_SIGNING_SECRET: secret(),
    MEDIA_DIR: mediaDir,
    SMTP_HOST: '127.0.0.1',
    EMAIL_FROM: 'OneBridge check <no-reply@example.com>',
    // Placeholders: nothing is sent during a check.
    WHATSAPP_AUTH_KEY: 'check-only',
    WHATSAPP_INTEGRATED_NUMBER: '910000000000',
    // Cloudflare's published always-pass test secret; nothing real is checked.
    TURNSTILE_SECRET: '1x0000000000000000000000000000000AA',
    // Payments refuses to start in production without Razorpay settings. These are made up: the
    // client sends nothing until a checkout, and these checks never complete one.
    RAZORPAY_KEY_ID: 'rzp_test_startcheck',
    RAZORPAY_KEY_SECRET: secret(),
    RAZORPAY_WEBHOOK_SECRET: secret(),
  };
  const api = startNode('production API', [path.join(rootDir, 'scripts', 'prod-api.mjs')], { cwd: rootDir, env });
  const stop = async () => {
    await stopNode(api);
    await mongo.stop().catch(() => undefined);
  };

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const services = await waitFor(api, `${baseUrl}/healthz`, async (res) => {
      const body = await res.json();
      const all = Object.values(body.services ?? {});
      const ok = res.status === 200 && all.length > 0 && all.every((state) => state === 'ok');
      return { ok, value: ok ? body.services : JSON.stringify(body) };
    });
    return { baseUrl, env, services, stop };
  } catch (err) {
    await stop();
    throw err;
  }
}
