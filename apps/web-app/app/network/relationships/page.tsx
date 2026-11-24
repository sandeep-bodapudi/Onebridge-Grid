'use client';

import React from 'react';
import { MemberPageShell } from '../../../src/features/profile';
import { RelationshipsPage } from '../../../src/features/relationships';

export default function RelationshipsRoute() {
  return (
    <MemberPageShell>
      {(session) => (
        <RelationshipsPage companyId={session?.companyId || ''} />
      )}
    </MemberPageShell>
  );
}
