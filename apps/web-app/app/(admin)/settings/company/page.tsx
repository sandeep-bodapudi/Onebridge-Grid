'use client';

import React from 'react';
import { EmptyState } from '@onebridge/ui-kit';
import { BrandKitFeature } from '../../../../src/features/brand-kit';
import { useAdmin } from '../../../../src/shell/AdminFrame';

export default function CompanySettingsPage() {
  const { tenantId, role, isAdmin, companyName } = useAdmin();
  if (!isAdmin) return <EmptyState message="Only owners and admins can change company settings." />;
  return <BrandKitFeature tenantId={tenantId} userRole={(role as 'owner' | 'admin') || 'admin'} companyName={companyName} />;
}
