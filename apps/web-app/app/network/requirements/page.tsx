'use client';

import React from 'react';
import { MemberPageShell } from '../../../src/features/profile';
import { RequirementsDashboardPage } from '../../../src/features/requirements';

export default function RequirementsRoute() {
  return (
    <MemberPageShell>
      {(session) => (
        <RequirementsDashboardPage companyId={session?.companyId || ''} />
      )}
    </MemberPageShell>
  );
}
