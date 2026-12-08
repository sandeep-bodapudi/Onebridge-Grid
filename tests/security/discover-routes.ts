import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

/** Every HTTP route declared by a Nest controller, as "METHOD service/path". */
export function discoverRoutes(): string[] {
  const routes = new Set<string>();
  const decorator =
    /@(Controller|Get|Post|Put|Patch|Delete|All)\(\s*(?:'([^']*)'|\{[^}]*path:\s*'([^']*)'[^}]*\}|\[([^\]]*)\])?\s*\)/g;

  for (const service of fs.readdirSync(path.join(ROOT, 'services'))) {
    const srcDir = path.join(ROOT, 'services', service, 'src');
    if (!fs.existsSync(srcDir)) continue;
    for (const file of fs.readdirSync(srcDir, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue;
      const source = fs.readFileSync(path.join(srcDir, file), 'utf8');
      let prefix: string | null = null;
      for (const match of source.matchAll(decorator)) {
        const [, kind, single, fromObject, list] = match;
        if (kind === 'Controller') {
          prefix = single ?? fromObject ?? '';
          continue;
        }
        if (prefix === null) continue;
        const paths = list !== undefined ? [...list.matchAll(/'([^']*)'/g)].map((m) => m[1]) : [single ?? ''];
        for (const p of paths) {
          const joined = [prefix, p].map((s) => s.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
          routes.add(`${kind.toUpperCase()} ${service}/${joined}`);
        }
      }
    }
  }
  return [...routes].sort();
}
