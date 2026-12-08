'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { OpsSession } from './types';

/**
 * Staff sign-in for the ops console. The access token is held in memory only; a reload restores
 * it from the httpOnly refresh cookie. Roles shown here only decide what to draw: every API call
 * is checked again by the service.
 */

export const IDENTITY_API_BASE = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:4001';

let token: string | null = null;
/** undefined until we know whether someone is signed in. */
let session: OpsSession | null | undefined;
let restoring: Promise<void> | null = null;
const listeners = new Set<() => void>();

function sessionFrom(accessToken: string): OpsSession | null {
  try {
    const claims = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { personId: claims.sub, platformRoles: claims.platformRoles ?? [], mfaVerified: claims.mfaVerified === true };
  } catch {
    return null;
  }
}

export function setOpsToken(accessToken: string | null): void {
  token = accessToken;
  session = accessToken ? sessionFrom(accessToken) : null;
  listeners.forEach((notify) => notify());
}

export const getOpsToken = () => token;

export async function identityPost<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${IDENTITY_API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'onebridge-csrf-token' },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || data.title || 'Could not sign in. Try again.');
  return data as T;
}

/** Uses the refresh cookie. Resolves false when there is no usable sign-in. */
export async function refreshOpsToken(): Promise<boolean> {
  try {
    const data = await identityPost<{ accessToken?: string }>('/auth/refresh');
    setOpsToken(data.accessToken ?? null);
  } catch {
    setOpsToken(null);
  }
  return !!token;
}

export async function signOutOps(): Promise<void> {
  await identityPost('/auth/logout').catch(() => undefined);
  setOpsToken(null);
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function useOpsSession(): OpsSession | null | undefined {
  const current = useSyncExternalStore(subscribe, () => session, () => undefined);
  useEffect(() => {
    // Refresh tokens rotate, so several components asking at once must share one request.
    if (session === undefined && !restoring) {
      restoring = refreshOpsToken().then(() => {
        restoring = null;
      });
    }
  }, []);
  return current;
}
