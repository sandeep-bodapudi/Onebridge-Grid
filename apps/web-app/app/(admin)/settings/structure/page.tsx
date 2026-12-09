'use client';

import React from 'react';
import { EmptyState } from '@onebridge/ui-kit';
import { OrgStructureFeature } from '../../../../src/features/structure';
import { useAdmin } from '../../../../src/shell/AdminFrame';

export default function StructureSettingsPage() {
  const { tenantId, isAdmin, plan } = useAdmin();
  if (!isAdmin) return <EmptyState message="Only owners and admins can change company settings." />;
  return <OrgStructureFeature tenantId={tenantId} plan={plan === 'free' ? 'starter' : plan} />;
}
