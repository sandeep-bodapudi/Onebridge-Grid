/**
 * Hosted prototype API: identity, organization and cards in ONE Node process
 * sharing ONE InMemoryEventBus (the same composition as `pnpm dev`,
 * ADR-0003 / D-F10-EVENTBUS), behind a single public port:
 *
 *   $PORT/identity/*      -> identity      (internal :4001)
 *   $PORT/organization/*  -> organization  (internal :4002)
 *   $PORT/cards/*         -> cards         (internal :4003)
 *   $PORT/healthz         -> 200 when all three answer
 *   $PORT/demo/reset      -> POST with X-Demo-Reset-Key: exits so the host restarts it with fresh demo data
 *
 * The admin app reaches it through its own /svc/* rewrites, so the refresh
 * cookie stays first-party (D-DEMO-HOSTING). Data lives in an in-memory MongoDB
 * unless MONGODB_URI is set, and the demo company is seeded on every boot.
 *
 * Build first:  pnpm --filter "@onebridge/shared" --filter "@onebridge/api-contracts" run build
 *               pnpm --filter "@onebridge/identity" --filter "@onebridge/organization" --filter "@onebridge/cards" run build
 * Then:         DEMO_MODE=true node scripts/demo-server.mjs
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { proxy, proxyUpgrade, servicesAnswer } from './lib/proxy.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = (msg) => console.log(`[demo-server] ${msg}`);

// This launcher runs the fake OTP provider (code 123456) and must never hold real customer data.
if (process.env.DEMO_MODE !== 'true') {
  console.error('[demo-server] Refusing to start: set DEMO_MODE=true. This server is for the hosted prototype only.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') {
  console.error('[demo-server] NODE_ENV=production forbids the fake OTP provider; the demo runs NODE_ENV=development (D-DEMO-HOSTING).');
  process.exit(1);
}

const required = ['APP_URL', 'WEB_PUBLIC_URL', 'JWT_SECRET', 'INTERNAL_SERVICE_KEY', 'REVALIDATION_SIGNING_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`[demo-server] Missing environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const DEFAULTS = {
  NODE_ENV: 'development',
  ENABLE_FAKE_OTP: 'true',
  COOKIE_SECURE: 'true',
  // The admin app reaches identity at /svc/identity/*, so the refresh cookie must be scoped to that path.
  COOKIE_PATH: '/svc/identity/auth',
  DEMO_LEADS_PANEL: 'true',
  REVALIDATE_WEB_PUBLIC: 'true',
  IDENTITY_API_URL: 'http://127.0.0.1:4001',
  SHORT_LINK_BASE_URL: `${process.env.WEB_PUBLIC_URL}/r`,
  ALLOW_REMOTE_SEED: process.env.MONGODB_URI ? 'true' : 'false',
};
for (const [k, v] of Object.entries(DEFAULTS)) if (!process.env[k]) process.env[k] = v;

const PORT = Number(process.env.PORT || 8080);
const TARGETS = { identity: 4001, organization: 4002, cards: 4003, profiles: 4004, social: 4005, search: 4006, messaging: 4007, notifications: 4008, moderation: 4009, media: 4012, calls: 4013 };
const apps = [];
let mongod = null;
let handle = null;

const importDist = (rel) => import(pathToFileURL(path.join(rootDir, rel)).href);

async function startServices() {
  if (!process.env.MONGODB_URI) {
    log('Starting in-memory MongoDB (data resets on restart)...');
    mongod = await MongoMemoryServer.create({ instance: { dbName: 'onebridge_demo' } });
    process.env.MONGODB_URI = `${mongod.getUri()}onebridge_demo`;
  }

  const shared = await importDist('packages/shared/dist/index.js');
  const identity = await importDist('services/identity/dist/app.js');
  const identityEnv = await importDist('services/identity/dist/config/env.js');
  const organization = await importDist('services/organization/dist/app.js');
  const organizationEnv = await importDist('services/organization/dist/config/env.js');
  const cards = await importDist('services/cards/dist/app.js');
  const cardsEnv = await importDist('services/cards/dist/config/env.js');
  const profiles = await importDist('services/profiles/dist/app.js');
  const profilesEnv = await importDist('services/profiles/dist/config/env.js');
  const social = await importDist('services/social/dist/app.js');
  const socialEnv = await importDist('services/social/dist/config/env.js');
  const search = await importDist('services/search/dist/app.js');
  const searchEnv = await importDist('services/search/dist/config/env.js');
  const messaging = await importDist('services/messaging/dist/app.js');
  const messagingEnv = await importDist('services/messaging/dist/config/env.js');
  const notifications = await importDist('services/notifications/dist/app.js');
  const notificationsEnv = await importDist('services/notifications/dist/config/env.js');
  const media = await importDist('services/media/dist/app.js');
  const mediaEnv = await importDist('services/media/dist/config/env.js');
  const calls = await importDist('services/calls/dist/app.js');
  const callsEnv = await importDist('services/calls/dist/config/env.js');
  const moderation = await importDist('services/moderation/dist/app.js');
  const moderationEnv = await importDist('services/moderation/dist/config/env.js');

  handle = await shared.connectMongo(process.env.MONGODB_URI);
  const eventBus = new shared.InMemoryEventBus();

  const identityApp = await identity.createApp({
    envConfig: { ...identityEnv.loadAndValidateEnv(), port: TARGETS.identity },
    connectionHandle: handle,
  });
  await identityApp.listen(TARGETS.identity, '127.0.0.1');
  apps.push(identityApp);

  const mediaApp = await media.createApp({
    envConfig: { ...mediaEnv.loadAndValidateEnv(), port: TARGETS.media },
    connectionHandle: handle,
  });
  await mediaApp.listen(TARGETS.media, '127.0.0.1');
  apps.push(mediaApp);

  // Cards subscribes to organization events, so it starts first.
  const cardsApp = await cards.createApp({
    envConfig: { ...cardsEnv.loadAndValidateEnv(), port: TARGETS.cards },
    connectionHandle: handle,
    eventBus,
  });
  await cardsApp.listen(TARGETS.cards, '127.0.0.1');
  apps.push(cardsApp);

  // N01 member profiles (subscribes to org and seat events before organization starts).
  const profilesApp = await profiles.createApp({
    envConfig: { ...profilesEnv.loadAndValidateEnv(), port: TARGETS.profiles },
    connectionHandle: handle,
    eventBus,
  });
  await profilesApp.listen(TARGETS.profiles, '127.0.0.1');
  apps.push(profilesApp);

  // N04 follow (company summaries from org events, member summaries from profiles).
  const socialApp = await social.createApp({
    envConfig: { ...socialEnv.loadAndValidateEnv(), port: TARGETS.social, profilesApiUrl: `http://127.0.0.1:${TARGETS.profiles}` },
    connectionHandle: handle,
    eventBus,
  });
  await socialApp.listen(TARGETS.social, '127.0.0.1');
  apps.push(socialApp);

  // N03 search (indexes company, company page and member events).
  const searchApp = await search.createApp({
    envConfig: {
      ...searchEnv.loadAndValidateEnv(),
      port: TARGETS.search,
      cardsApiUrl: `http://127.0.0.1:${TARGETS.cards}`,
      profilesApiUrl: `http://127.0.0.1:${TARGETS.profiles}`,
    },
    connectionHandle: handle,
    eventBus,
  });
  await searchApp.listen(TARGETS.search, '127.0.0.1');
  apps.push(searchApp);

  // N08 messaging (company, seat and follow read models from events; WebSocket at /realtime).
  const messagingApp = await messaging.createApp({
    envConfig: {
      ...messagingEnv.loadAndValidateEnv(),
      port: TARGETS.messaging,
      profilesApiUrl: `http://127.0.0.1:${TARGETS.profiles}`,
      mediaApiUrl: `http://127.0.0.1:${TARGETS.media}`,
      cardsApiUrl: `http://127.0.0.1:${TARGETS.cards}`,
    },
    connectionHandle: handle,
    eventBus,
  });
  await messagingApp.listen(TARGETS.messaging, '127.0.0.1');
  apps.push(messagingApp);

  // N11 calls (callback scheduling, card lead routing).
  const callsApp = await calls.createApp({
    envConfig: {
      ...callsEnv.loadAndValidateEnv(),
      port: TARGETS.calls,
      cardsApiUrl: `http://127.0.0.1:${TARGETS.cards}`,
    },
    connectionHandle: handle,
    eventBus,
  });
  await callsApp.listen(TARGETS.calls, '127.0.0.1');
  apps.push(callsApp);

  // N09 moderation (reports, bilateral blocks, actions, appeals).
  const moderationApp = await moderation.createApp({
    envConfig: { ...moderationEnv.loadAndValidateEnv(), port: TARGETS.moderation },
    connectionHandle: handle,
    eventBus,
  });
  await moderationApp.listen(TARGETS.moderation, '127.0.0.1');
  apps.push(moderationApp);

  // F22 notifications (subscribes to lead, conversation, follow, invite, call events).
  const notificationsApp = await notifications.createApp({
    envConfig: { ...notificationsEnv.loadAndValidateEnv(), port: TARGETS.notifications },
    connectionHandle: handle,
    eventBus,
  });
  await notificationsApp.listen(TARGETS.notifications, '127.0.0.1');
  apps.push(notificationsApp);

  const organizationApp = await organization.createApp({
    envConfig: { ...organizationEnv.loadAndValidateEnv(), port: TARGETS.organization },
    connectionHandle: handle,
    eventBus,
  });
  await organizationApp.listen(TARGETS.organization, '127.0.0.1');
  apps.push(organizationApp);
  log('identity, organization, cards, profiles, social, search, messaging, calls, moderation, notifications and media are running (shared event bus)');
}

async function healthy() {
  return (await servicesAnswer(Object.values(TARGETS))).every(Boolean);
}

let ready = false;

const router = http.createServer(async (req, res) => {
  const url = req.url || '/';
  if (url === '/healthz') {
    const ok = ready && (await healthy());
    res.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: ok ? 'ok' : 'starting' }));
    return;
  }
  if (url === '/demo/reset' && req.method === 'POST') {
    const key = process.env.DEMO_RESET_KEY;
    if (!key || req.headers['x-demo-reset-key'] !== key) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ title: 'Forbidden', status: 403 }));
      return;
    }
    res.writeHead(202, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'restarting', detail: 'Fresh demo data in about a minute.' }));
    log('Reset requested: exiting so the host restarts with fresh demo data');
    setTimeout(() => shutdown(0), 300);
    return;
  }
  const match = url.match(/^\/(identity|organization|cards|profiles|social|search|messaging|notifications|media)(\/.*)?$/);
  if (!match) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ title: 'Not Found', status: 404 }));
    return;
  }
  if (!ready) {
    res.writeHead(503, { 'Content-Type': 'application/problem+json', 'Retry-After': '10' });
    res.end(JSON.stringify({ title: 'Service Unavailable', status: 503, detail: 'The demo is starting. Try again in a moment.' }));
    return;
  }
  proxy(req, res, TARGETS[match[1]], match[2] || '/');
});

function runSeed() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(rootDir, 'scripts/demo-seed.mjs')], {
      stdio: 'inherit',
      env: {
        ...process.env,
        IDENTITY_URL: `http://127.0.0.1:${TARGETS.identity}`,
        ORGANIZATION_URL: `http://127.0.0.1:${TARGETS.organization}`,
        CARDS_URL: `http://127.0.0.1:${TARGETS.cards}`,
        PROFILES_URL: `http://127.0.0.1:${TARGETS.profiles}`,
        SOCIAL_URL: `http://127.0.0.1:${TARGETS.social}`,
        MESSAGING_URL: `http://127.0.0.1:${TARGETS.messaging}`,
        NOTIFICATIONS_URL: `http://127.0.0.1:${TARGETS.notifications}`,
        MEDIA_URL: `http://127.0.0.1:${TARGETS.media}`,
      },
    });
    child.on('exit', (code) => resolve(code === 0));
  });
}

async function shutdown(code = 0) {
  router.close();
  for (const app of apps) await app.close().catch(() => undefined);
  if (handle) await handle.close().catch(() => undefined);
  if (mongod) await mongod.stop().catch(() => undefined);
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

router.on('upgrade', (req, socket, head) => {
  const match = (req.url || '/').match(/^\/messaging(\/realtime(\?.*)?)$/);
  if (!ready || !match) return socket.destroy();
  proxyUpgrade(req, socket, head, TARGETS.messaging, match[1]);
});

router.listen(PORT, () => log(`Listening on :${PORT}`));
startServices()
  .then(async () => {
    ready = true;
    if (process.env.DEMO_SEED !== 'false') {
      const ok = await runSeed();
      log(ok ? 'Demo data ready' : 'Demo seed failed; the services are still up');
    }
  })
  .catch(async (err) => {
    console.error('[demo-server] Startup failed:', err);
    await shutdown(1);
  });
