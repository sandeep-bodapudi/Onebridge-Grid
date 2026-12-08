import React from 'react';
import type { Metadata } from 'next';
import { CompanyPageView, companyMetadata, fetchCompany } from '../../lib/company-page';
import { enabledFeatures } from '../../lib/features';

// F26: public company page, rebuilt at most once a minute.
export const revalidate = 60;

interface PageProps {
  params: Promise<{ company: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  return companyMetadata(await fetchCompany(params.company), `/${params.company}`);
}

export default async function CompanyPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const company = await fetchCompany(params.company);
  const canFollow = (await enabledFeatures()).has('network_profiles_directory');
  return <CompanyPageView canFollow={canFollow} company={company} path={`/${params.company}`} />;
}
