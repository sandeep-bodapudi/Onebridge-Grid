/**
 * Starts what customers will actually run and fails if it does not come up:
 *   1. the production API runner (scripts/prod-api.mjs) with every service, against a throwaway MongoDB;
 *   2. `next start` for the admin app and the public site.
 *
 * Build first: packages, every service, web-app and web-public. No real provider is contacted and
 * none of the runner's start-up checks is relaxed.
 *
 * Run: pnpm check:start
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { assertPortsFree, rootDir, startNode, startProductionApi, stopNode, waitFor } from './lib/start-api.mjs';

const API_PORT = 8180;
const APPS = [
  { name: 'web-app', port: 3180, page: '/login' },
  { name: 'web-public', port: 3181, page: '/privacy' },
];
const stops = [];

async function checkApp({ name, port, page }) {
  const appDir = path.join(rootDir, 'apps', name);
  const nextBin = createRequire(path.join(appDir, 'package.json')).resolve('next/dist/bin/next');
  const app = startNode(name, [nextBin, 'start', '-p', String(port)], {
    cwd: appDir,
    env: { ...process.env, NODE_ENV: 'production' },
  });
  stops.push(() => stopNode(app));
  await waitFor(app, `http://127.0.0.1:${port}${page}`, async (res) => ({ ok: res.status === 200, value: res.status }));
  console.log(`  ${name.padEnd(14)} ${page} answered 200`);
}

try {
  await assertPortsFree(APPS.map((a) => a.port));
  console.log('Starting the production API');
  const api = await startProductionApi({
    port: API_PORT,
    appUrl: `http://localhost:${APPS[0].port}`,
    webPublicUrl: `http://localhost:${APPS[1].port}`,
  });
  stops.push(api.stop);
  for (const [name, state] of Object.entries(api.services)) console.log(`  ${name.padEnd(14)} ${state}`);
  console.log('Starting the web apps');
  for (const app of APPS) await checkApp(app);
  console.log('Start check passed');
} catch (err) {
  console.error(`Start check FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  for (const stop of stops.reverse()) await stop();
  // Child pipes and the database driver can keep the event loop open.
  process.exit(process.exitCode ?? 0);
}
