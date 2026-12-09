// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import HomePage from '../../app/page';
import { COPY } from './copy';

expect.extend(toHaveNoViolations);

async function page(lang?: string) {
  return render(await HomePage({ searchParams: Promise.resolve({ lang }) }));
}

describe('Landing page', () => {
  it('explains the product in English and keeps the sign-up and sign-in links', async () => {
    const { container } = await page();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(COPY.en.title);
    expect(screen.getByTestId('home-sign-up').getAttribute('href')).toBe('/signup');
    expect(screen.getByTestId('home-sign-in').getAttribute('href')).toBe('/login');
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(6);
    const results = await axe(container);
    // @ts-expect-error - axe matcher is added with expect.extend above
    expect(results).toHaveNoViolations();
  });

  it('shows Hindi with ?lang=hi and a way back to English', async () => {
    const { container } = await page('hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(COPY.hi.title);
    expect(container.querySelector('[lang="hi"]')).not.toBeNull();
    expect(screen.getByText('English').getAttribute('href')).toBe('/');
  });

  it('claims nothing that is switched off: no network, feed or RFQ words', async () => {
    const { container } = await page();
    expect(container.textContent).not.toMatch(/network|feed|\bRFQ\b|follow companies/i);
  });

  it('shows plans without invented prices', async () => {
    await page();
    expect(screen.getAllByText('Prices coming soon')).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(/₹\s?\d/);
  });
});
