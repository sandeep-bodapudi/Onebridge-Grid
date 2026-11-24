'use client';

import React from 'react';
import { MemberPageShell } from '../../src/features/profile';
import { FeedPage } from '../../src/features/feed';

export default function FeedRoute() {
  return (
    <MemberPageShell>
      {(session) => (
        <FeedPage companyId={session.companyId} />
      )}
    </MemberPageShell>
  );
}

