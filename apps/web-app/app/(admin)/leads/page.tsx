'use client';

import React from 'react';
import { EmptyState, PageHeader } from '@onebridge/ui-kit';
import { LeadsFeature } from '../../../src/features/leads';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function LeadsPage() {
  const { tenantId, leadsEnabled } = useAdmin();
  if (!leadsEnabled) {
    return (
      <div className="space-y-6">
        <PageHeader title="Leads" subtitle="People who shared their details with your company." />
        <EmptyState message="Leads are not switched on for your company yet." />
      </div>
    );
  }
  return <LeadsFeature tenantId={tenantId} />;
}
