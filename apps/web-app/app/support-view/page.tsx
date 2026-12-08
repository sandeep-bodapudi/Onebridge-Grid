'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../src/api-client';

/**
 * The ops console opens this with the support token after `#`, which browsers never send to a
 * server. The token is kept in memory only, so a reload ends the view.
 */
export default function SupportViewPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (token) {
      window.history.replaceState(null, '', window.location.pathname);
      apiClient.startSupportView(token);
    }
    if (apiClient.getSupportView()) router.replace('/dashboard');
    else setFailed(true);
  }, [router]);

  return (
    <main className="p-8">
      <p role="status">{failed ? 'This support link is not valid or has expired. Start again from the ops console.' : 'Opening the support view…'}</p>
    </main>
  );
}
