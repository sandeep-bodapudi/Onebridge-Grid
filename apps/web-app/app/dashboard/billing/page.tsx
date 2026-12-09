import { redirect } from 'next/navigation';

/** Plan and billing now live under Settings. */
export default function BillingRedirect() {
  redirect('/settings/billing');
}
