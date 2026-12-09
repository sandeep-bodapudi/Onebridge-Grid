'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { HomeFeature } from '../../../src/features/home';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function HomePage() {
  const router = useRouter();
  const admin = useAdmin();
  return (
    <HomeFeature
      tenantId={admin.tenantId}
      isAdmin={admin.isAdmin}
      firstName={admin.displayName.split(/\s+/)[0]}
      companyName={admin.companyName}
      org={admin.org}
      brandKit={admin.brandKit}
      selfPersonId={admin.profile.person?.id}
      leadsEnabled={admin.leadsEnabled}
      onOpen={(route) => router.push(route)}
    />
  );
}
