'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { routeForOldHash } from '../../src/shell/old-links';

/** Old bookmarks and emails point at /dashboard#cards and the like. Send them to the new address. */
export default function DashboardRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(routeForOldHash(window.location.hash));
  }, [router]);
  return null;
}
