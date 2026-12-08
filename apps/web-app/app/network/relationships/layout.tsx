import React from 'react';
import { FeatureRoute } from '../../../src/flags/FeatureRoute';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FeatureRoute feature="network_relationships">{children}</FeatureRoute>;
}
