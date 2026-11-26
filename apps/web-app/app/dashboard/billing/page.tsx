'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../../src/api-client';
import { BillingFeature } from '../../../src/features/billing/BillingFeature';

export default function BillingDashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState<string>('owner');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        if (!apiClient.getAccessToken()) {
          await apiClient.silentRefresh();
        }
        const me = (await apiClient.getMe()) as {
          activeTenant?: { role?: string };
        };
        if (me.activeTenant?.role) {
          setRole(me.activeTenant.role);
        }
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="text-sm font-mono text-[#a39fa2]">Loading Billing & Plans...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131213] text-[#f2efe9] p-6 md:p-8">
      <BillingFeature userRole={role} />
    </div>
  );
}

