'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { MemberPageShell } from '../../src/features/profile';
import { NotificationsFeature } from '../../src/features/notifications';

export default function NotificationsPage() {
  const router = useRouter();

  return (
    <MemberPageShell>
      {() => (
        <div className="py-6 px-4">
          <NotificationsFeature onNavigate={(url) => router.push(url)} />
        </div>
      )}
    </MemberPageShell>
  );
}
