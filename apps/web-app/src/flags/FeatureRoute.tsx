'use client';

import React from 'react';
import { notFound } from 'next/navigation';
import type { FeatureKey } from '@onebridge/shared/browser';
import { useFeatures } from './useFeatures';

/** A page of a switched-off feature is the normal "page not found". */
export function FeatureRoute({ feature, children }: { feature: FeatureKey; children: React.ReactNode }) {
  const features = useFeatures();
  if (!features) return null;
  if (!features.has(feature)) notFound();
  return <>{children}</>;
}
