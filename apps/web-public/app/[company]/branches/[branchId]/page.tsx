import React from 'react';
import type { Metadata } from 'next';
import { CompanyPageView, companyMetadata, fetchCompany } from '../../../../lib/company-page';
import { enabledFeatures } from '../../../../lib/features';

// Branch standee QR codes open the company page with that branch first.
export const revalidate = 60;

interface PageProps {
  params: Promise<{ company: string; branchId: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  // Canonical is the company page, so branch links do not compete with it in search.
  return companyMetadata(await fetchCompany(params.company, params.branchId), `/${params.company}`);
}

export default async function CompanyBranchPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const company = await fetchCompany(params.company, params.branchId);
  const canFollow = (await enabledFeatures()).has('network_profiles_directory');
  return <CompanyPageView canFollow={canFollow} company={company} path={`/${params.company}`} branchId={params.branchId} />;
}
