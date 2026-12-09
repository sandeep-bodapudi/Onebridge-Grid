'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { MessagesApp, type NewConversationTarget } from '../../src/features/messages';
import { CompanyOrMemberFrame } from '../../src/shell/CompanyOrMemberFrame';
import { useAdmin } from '../../src/shell/AdminFrame';

/** ?to=member:<personId> or company:<tenantId>, with &name= and optional &card=<seatId>. */
function parseTarget(params: URLSearchParams): NewConversationTarget | undefined {
  const [type, ...rest] = (params.get('to') ?? '').split(':');
  const id = rest.join(':');
  if ((type !== 'member' && type !== 'company') || !id) return undefined;
  return { type, id, name: (params.get('name') ?? '').slice(0, 120) || (type === 'company' ? 'this company' : 'this member'), viaCardSeatId: params.get('card') || undefined };
}

/** Inside the company area the session comes from the company frame. */
function CompanyMessages() {
  const params = useSearchParams();
  const { profile, tenantId, role } = useAdmin();
  return (
    <MessagesApp
      session={{ personId: profile?.person?.id ?? '', name: profile?.person?.name, hasCompany: true, companyId: tenantId, companyRole: role }}
      initialInbox={params.get('inbox') === 'personal' ? 'personal' : 'company'}
      initialConversationId={params.get('c') ?? undefined}
      target={parseTarget(params)}
    />
  );
}

function MessagesPageBody() {
  const params = useSearchParams();
  return (
    <CompanyOrMemberFrame>
      {(session) =>
        session ? (
          <MessagesApp session={session} initialInbox="personal" initialConversationId={params.get('c') ?? undefined} target={parseTarget(params)} />
        ) : (
          <CompanyMessages />
        )
      }
    </CompanyOrMemberFrame>
  );
}

/** N08: real-time messages (personal inbox and company inbox). */
export default function MessagesPage() {
  return (
    <React.Suspense fallback={null}>
      <MessagesPageBody />
    </React.Suspense>
  );
}
