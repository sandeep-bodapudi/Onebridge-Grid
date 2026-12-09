'use client';

import React from 'react';
import { EmptyState } from '@onebridge/ui-kit';
import { AuditLogFeature } from '../../../../src/features/audit-log';
import { useAdmin } from '../../../../src/shell/AdminFrame';

export default function HistorySettingsPage() {
  const { tenantId, role, isAdmin, profile, ownCardName } = useAdmin();
  if (!isAdmin) return <EmptyState message="Only owners and admins can see the history of changes." />;
  return (
    <AuditLogFeature
      tenantId={tenantId}
      userRole={(role as 'owner' | 'admin') || 'admin'}
      selfPersonId={profile.person?.id}
      selfName={profile.person?.name || ownCardName}
    />
  );
}
