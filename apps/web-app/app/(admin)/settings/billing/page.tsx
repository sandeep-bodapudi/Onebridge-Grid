'use client';

import React from 'react';
import { EmptyState } from '@onebridge/ui-kit';
import { BillingFeature } from '../../../../src/features/billing/BillingFeature';
import { useAdmin } from '../../../../src/shell/AdminFrame';

export default function BillingSettingsPage() {
  const { role, isAdmin } = useAdmin();
  if (!isAdmin) return <EmptyState message="Only owners and admins can see the plan and billing." />;
  return <BillingFeature userRole={role} />;
}
