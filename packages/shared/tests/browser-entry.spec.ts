import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

/** Every file reachable from `entry`, and every package it imports from outside the folder. */
function importsOf(entry: string) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [path.join(src, entry)];
  while (queue.length) {
    const file = queue.pop()!;
    if (files.has(file)) continue;
    files.add(file);
    const code = fs.readFileSync(file, 'utf8');
    for (const match of code.matchAll(/^(?:(?:import|export)(?!\s+type\b)[^'";=()]*?\bfrom|import)\s*['"]([^'"]+)['"]/gm)) {
      const from = match[1]!;
      if (from.startsWith('.')) queue.push(path.resolve(path.dirname(file), from.replace(/\.js$/, '.ts')));
      else packages.add(from);
    }
  }
  return { files, packages };
}

describe('@onebridge/shared/browser', () => {
  it('pulls in no package and no node module', () => {
    const { files, packages } = importsOf('browser.ts');
    expect([...packages]).toEqual([]);
    expect(files.size).toBeGreaterThan(5);
  });

  it('would catch a server module (the check itself works)', () => {
    expect(importsOf('index.ts').packages).toContain('node:crypto');
  });
});
