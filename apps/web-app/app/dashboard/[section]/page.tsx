import { redirect } from 'next/navigation';

const SECTION_ROUTES: Record<string, string> = {
  seats: '/people',
  cards: '/people',
  leads: '/leads',
  settings: '/settings',
  company: '/website',
};

/** Links in older notifications and emails, such as /dashboard/seats?offboarded=..., land on the matching area. */
export default async function DashboardSectionRedirect({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  redirect(SECTION_ROUTES[section] ?? '/home');
}
