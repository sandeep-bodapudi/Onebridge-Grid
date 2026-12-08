'use client';

import { useEffect, useState } from 'react';
import type { FeatureKey } from '@onebridge/shared/browser';
import { apiClient } from '../api-client';

/** Several parts of one screen ask at the same moment; they share one request. */
let pending: Promise<ReadonlySet<FeatureKey>> | null = null;

async function load(): Promise<ReadonlySet<FeatureKey>> {
  let companyId: string | undefined;
  try {
    if (!apiClient.getAccessToken()) await apiClient.silentRefresh();
    const me = (await apiClient.getMe()) as { activeTenant?: { tenantId?: string; id?: string } };
    companyId = me.activeTenant?.tenantId || me.activeTenant?.id;
  } catch {
    // Signed out: only features that are on for everyone.
  }
  return new Set(await apiClient.getEnabledFeatures(companyId).catch(() => []));
}

/** The switched-on features for the signed-in person's company. `null` while loading; empty if it cannot be read. */
export function useFeatures(): ReadonlySet<FeatureKey> | null {
  const [features, setFeatures] = useState<ReadonlySet<FeatureKey> | null>(null);

  useEffect(() => {
    let active = true;
    pending ??= load().finally(() => {
      pending = null;
    });
    pending.then((enabled) => {
      if (active) setFeatures(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  return features;
}
