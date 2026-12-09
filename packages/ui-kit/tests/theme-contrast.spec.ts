import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Reads the role colours out of tokens.css, so the test checks what the apps actually use. */
const css = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/styles/tokens.css'), 'utf8');

type Role = string;
function roles(block: string): Record<Role, number[]> {
  const out: Record<Role, number[]> = {};
  for (const m of block.matchAll(/--([a-z-]+):\s*(\d+) (\d+) (\d+);/g)) {
    if (!m[1].startsWith('color-')) out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}
const blockAfter = (marker: string): string => {
  const start = css.indexOf(marker);
  expect(start, `${marker} is in tokens.css`).toBeGreaterThan(-1);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open, i);
  }
  throw new Error('unbalanced');
};

const light = roles(blockAfter(':root {'));
const darkOverrides = roles(blockAfter('[data-theme="dark"] {'));
// Roles the dark block does not set (the main button) keep their light value.
const dark = { ...light, ...darkOverrides };
const darkFallback = roles(blockAfter(':root:not([data-theme="light"]) {').replace(/--color-[^;]*;/g, ''));

const luminance = ([r, g, b]: number[]) => {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Every text and background pair the design uses. Text must reach 4.5:1 (WCAG AA).
const TEXT_PAIRS: Array<[string, string]> = [
  ['ink', 'page'],
  ['ink', 'surface'],
  ['ink', 'selected'],
  ['muted', 'page'],
  ['muted', 'surface'],
  ['muted', 'selected'],
  ['on-action', 'action'],
  ['link', 'page'],
  ['link', 'surface'],
  ['status-new-text', 'status-new-bg'],
  ['status-contacted-text', 'status-contacted-bg'],
  ['status-won-text', 'status-won-bg'],
  ['status-lost-text', 'status-lost-bg'],
];

describe.each([
  ['light', light],
  ['dark', dark],
])('%s theme colours', (_name, theme) => {
  it.each(TEXT_PAIRS)('%s on %s reaches 4.5:1', (text, background) => {
    expect(theme[text], `${text} is defined`).toBeDefined();
    expect(theme[background], `${background} is defined`).toBeDefined();
    expect(contrast(theme[text], theme[background])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme values', () => {
  it('uses the approved values from the design rules (light)', () => {
    expect(light.page).toEqual([250, 247, 242]);
    expect(light.surface).toEqual([255, 255, 255]);
    expect(light.action).toEqual([246, 135, 19]);
    expect(dark.page).toEqual([19, 18, 19]);
    expect(dark.action).toEqual(light.action); // the main button is the same orange in both themes
  });

  it('gives a page without its script the same dark values as data-theme="dark"', () => {
    expect(darkFallback).toEqual(darkOverrides);
  });
});
