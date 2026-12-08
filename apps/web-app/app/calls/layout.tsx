import React from 'react';
import { FeatureRoute } from '../../src/flags/FeatureRoute';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FeatureRoute feature="request_a_call">{children}</FeatureRoute>;
}
