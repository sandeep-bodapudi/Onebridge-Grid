'use client';

import React from 'react';
import { AnalyticsFeature } from '../../../src/features/analytics';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function AnalyticsDashboardPage() {
  const { tenantId, role } = useAdmin();
  return <AnalyticsFeature tenantId={tenantId} userRole={role} />;
}
