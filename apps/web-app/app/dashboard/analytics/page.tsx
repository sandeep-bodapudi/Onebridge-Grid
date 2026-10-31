'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../../src/api-client';
import { AnalyticsFeature } from '../../../src/features/analytics';

export default function AnalyticsDashboardPage() {
  const router = useRouter();
  const [tenantId, setTenantId] = useState<string>('');
  const [role, setRole] = useState<string>('admin');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        if (!apiClient.getAccessToken()) {
          await apiClient.silentRefresh();
        }
        const me = (await apiClient.getMe()) as {
          activeTenant?: { tenantId?: string; id?: string; role?: string };
        };
        const activeTenantId = me.activeTenant?.tenantId || me.activeTenant?.id || '';
        setTenantId(activeTenantId);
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
        <div className="text-sm font-mono text-[#a39fa2]">Loading Analytics...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131213] text-[#f2efe9] p-6 md:p-8">
      <AnalyticsFeature tenantId={tenantId} userRole={role} />
    </div>
  );
}
