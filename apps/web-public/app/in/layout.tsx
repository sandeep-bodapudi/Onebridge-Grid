import React from 'react';
import { notFound } from 'next/navigation';
import { enabledFeatures } from '../../lib/features';

/** Switched off for the first release: not found until the feature is turned on. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await enabledFeatures()).has('network_profiles_directory')) notFound();
  return children;
}
