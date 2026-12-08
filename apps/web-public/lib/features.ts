import type { FeatureKey } from '@onebridge/shared/browser';

/** Switched-on features, for server-rendered pages. If it cannot be read, everything stays off. */
export async function enabledFeatures(tenantId?: string): Promise<ReadonlySet<FeatureKey>> {
  const base = (process.env.IDENTITY_SERVICE_URL || 'http://localhost:4001').replace(/\/+$/, '');
  try {
    const query = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    const res = await fetch(`${base}/flags/public${query}`, { next: { revalidate: 60 } });
    if (!res.ok) return new Set();
    return new Set(((await res.json()) as { enabled: FeatureKey[] }).enabled);
  } catch {
    return new Set();
  }
}
