'use client';

import React from 'react';
import { CompanyPageFeature } from '../../../src/features/company-page';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function WebsitePage() {
  const { tenantId, org, setOrg } = useAdmin();
  return <CompanyPageFeature tenantId={tenantId} organization={org} onOrganizationSaved={setOrg} />;
}
