'use client';

import React from 'react';
import { LeadsFeature } from '../../../src/features/leads';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function LeadsPage() {
  const { tenantId, isAdmin } = useAdmin();
  return <LeadsFeature tenantId={tenantId} canSeeEveryone={isAdmin} />;
}
