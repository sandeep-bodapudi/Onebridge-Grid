import { describe, it, expect } from 'vitest';
import { routeForOldHash } from './old-links';

describe('old dashboard links', () => {
  it.each([
    ['#overview', '/home'],
    ['#cards', '/people'],
    ['#seats', '/people'],
    ['#leads', '/leads'],
    ['#analytics', '/home'],
    ['#company', '/website'],
    ['#billing', '/settings/billing'],
    ['#structure', '/settings/structure'],
    ['#brand', '/settings/company'],
    ['#audit', '/settings/history'],
    ['#nfc', '/dashboard/nfc'],
  ])('sends %s to %s', (hash, route) => {
    expect(routeForOldHash(hash)).toBe(route);
  });

  it('sends a bare /dashboard or an unknown section to Home', () => {
    expect(routeForOldHash('')).toBe('/home');
    expect(routeForOldHash('#unknown')).toBe('/home');
  });
});
