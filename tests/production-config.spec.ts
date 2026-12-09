/** Keeps the production build and routing files in step with the code (Plan 1, phase 3, task 07). */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICES } from '../scripts/lib/next-public-env.mjs';
import { ADMIN_PATHS } from '../scripts/lib/admin-paths.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

function sources(dir: string): string[] {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    if (['node_modules', '.next', 'dist', 'tests'].includes(entry.name)) return [];
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(rel);
    return /\.(ts|tsx|mjs)$/.test(entry.name) ? [rel] : [];
  });
}

const envNames = (dirs: string[], pattern: RegExp) => [
  ...new Set(dirs.flatMap(sources).flatMap((file) => [...read(file).matchAll(pattern)].map((m) => m[1]))),
];

const appDirs = (app: string) => ['app', 'src', 'lib'].map((d) => `apps/${app}/${d}`);

describe('production configuration', () => {
  it('builds an address for every service the browser code calls', () => {
    const dirs = ['web-app', 'web-public', 'admin-console'].flatMap(appDirs);
    const used = envNames([...dirs, 'packages/ui-kit/src', 'packages/shared/src'], /process\.env\.NEXT_PUBLIC_([A-Z]+)_API_URL/g);
    expect(used.length).toBeGreaterThan(5);
    expect(used.map((n) => n.toLowerCase()).filter((n) => !SERVICES.includes(n))).toEqual([]);
  });

  it('builds every service the production api starts', () => {
    const targets = read('scripts/prod-api.mjs').match(/const TARGETS = \{([^}]*)\}/)![1];
    expect([...targets.matchAll(/(\w+):/g)].map((m) => m[1]).sort()).toEqual([...SERVICES].sort());
  });

  describe('routing to the web app', () => {
    const appDir = path.join(root, 'apps/web-app/app');
    // A folder in brackets, like (admin), groups pages without adding to the address: its children are the routes.
    const names = (dir: string): string[] =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== 'dev') // /dev is the component gallery: development only, deliberately not routed in production
        .flatMap((e) => (e.name.startsWith('(') ? names(path.join(dir, e.name)) : [e.name]));
    const routes = names(appDir).map((name) => (name === 'api' ? '/api/demo-access' : `/${name}`));
    const files = fs
      .readdirSync(path.join(root, 'apps/web-app/public'), { withFileTypes: true })
      .map((e) => (e.isDirectory() ? `/${e.name}/file` : `/${e.name}`));
    const wanted = ['/', ...routes, ...files];

    const caddy = read('deploy/Caddyfile').match(/@admin \{\s*path ([^\n]+)/)![1].split(/\s+/);
    const caddyMatches = (url: string) => caddy.some((p) => (p.endsWith('/*') ? url.startsWith(p.slice(0, -1)) : url === p));

    it('single server sends every web app path to the web app', () => {
      expect(wanted.filter((url) => !ADMIN_PATHS.some((p) => p.test(url)))).toEqual([]);
    });

    it('Caddy sends every web app path to the web app', () => {
      expect(wanted.filter((url) => !caddyMatches(url))).toEqual([]);
    });
  });

  it.each(['web-app', 'web-public'])('compose gives %s every server-side address it reads', (app) => {
    const used = envNames(appDirs(app), /process\.env\.((?!NEXT_PUBLIC_)[A-Z_]+_(?:SERVICE|API)_URL)/g);
    const block = read('docker-compose.yml').split(`\n  ${app}:\n`)[1].split(/\n(?: {2})?\S/)[0];
    expect(used.filter((name) => !block.includes(`${name}:`))).toEqual([]);
  });

  it('serves the ops console on its own host and lets staff sign in from it', () => {
    expect(read('deploy/Caddyfile')).toContain('ops.{$SITE_DOMAIN:onebridgecard.com} {');
    expect(read('docker-compose.yml')).toContain('\n  admin-console:\n');
    expect(read('docker-compose.yml')).toContain('OPS_URL:');
  });

  it('the image uses the package manager the repository declares', () => {
    const declared = JSON.parse(read('package.json')).packageManager;
    expect(read('Dockerfile')).toContain(`corepack prepare ${declared} --activate`);
  });
});
