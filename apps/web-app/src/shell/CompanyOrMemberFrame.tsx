'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../api-client';
import { MemberPageShell, type MemberSession } from '../features/profile';
import { AdminFrame } from './AdminFrame';

/**
 * Pages that people use whether or not they belong to a company (messages, notifications, their own
 * settings). People in a company get the normal company menu; others get the small member frame.
 */
export function CompanyOrMemberFrame({ children }: { children: (session: MemberSession | null) => React.ReactNode }) {
  const router = useRouter();
  const [hasCompany, setHasCompany] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      if (!apiClient.getAccessToken()) await apiClient.silentRefresh();
      const me = (await apiClient.getMe()) as { activeTenant?: { tenantId?: string; id?: string } };
      setHasCompany(Boolean(me.activeTenant?.tenantId || me.activeTenant?.id));
    })().catch(() => router.push('/login'));
  }, [router]);

  if (hasCompany === null) return null;
  if (hasCompany) return <AdminFrame>{children(null)}</AdminFrame>;
  return <MemberPageShell light>{(session) => children(session)}</MemberPageShell>;
}
