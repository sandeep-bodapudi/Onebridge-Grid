/** Where each old /dashboard#section link now lives. */
const OLD_HASH_ROUTES: Record<string, string> = {
  overview: '/home',
  analytics: '/home',
  cards: '/people',
  seats: '/people',
  leads: '/leads',
  company: '/website',
  nfc: '/dashboard/nfc',
  billing: '/settings/billing',
  structure: '/settings/structure',
  brand: '/settings/company',
  audit: '/settings/history',
};

export function routeForOldHash(hash: string): string {
  const key = hash.replace(/^#/, '');
  return OLD_HASH_ROUTES[key] ?? '/home';
}
