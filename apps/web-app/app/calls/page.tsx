'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { MemberPageShell } from '../../src/features/profile';
import { CallsApp } from '../../src/features/calls';

function CallsPageBody() {
  const params = useSearchParams();
  const initialTab = params.get('tab') === 'org' ? 'org' : 'my';

  return (
    <MemberPageShell light>
      {(session) => (
        <CallsApp
          initialTab={initialTab}
          companyId={session.companyId}
          isOrgMember={Boolean(session.companyId)}
        />
      )}
    </MemberPageShell>
  );
}

/** N11: Calls and callback requests */
export default function CallsPage() {
  return (
    <React.Suspense fallback={null}>
      <CallsPageBody />
    </React.Suspense>
  );
}
