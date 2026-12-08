import type { TenantSummary, SupportRequestItem } from './types';
import type { KybQueueItem } from './KybQueueView';
import type { StudentVerification } from '@onebridge/api-contracts';
import type { NfcFulfilmentOrder } from '../app/nfc/page';
import type { AdminDeliveryLog } from '../app/notifications/page';
import type { FeatureFlagItem } from './FeatureFlagsView';
import { IDENTITY_API_BASE, getOpsToken, refreshOpsToken } from './ops-auth';

const ORG_API_BASE = process.env.NEXT_PUBLIC_ORGANIZATION_API_URL || 'http://localhost:4002';
const PAYMENTS_API_BASE = process.env.NEXT_PUBLIC_PAYMENTS_API_URL || 'http://localhost:4010';
const NOTIFICATIONS_API_BASE = process.env.NEXT_PUBLIC_NOTIFICATIONS_API_URL || 'http://localhost:4008';

export const NO_ACCESS = 'Your account does not have access to this. Ask a super admin.';
export const LOAD_FAILED = 'Could not load. Try again.';

/** Every ops call: signed, and failing loudly. Nothing is ever made up when a call fails. */
async function call<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const send = () =>
    fetch(url, {
      method,
      cache: 'no-store',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(getOpsToken() ? { Authorization: `Bearer ${getOpsToken()}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  let res: Response;
  try {
    res = await send();
    // An expired token is refreshed once; if that fails the guard shows the sign-in screen.
    if (res.status === 401 && (await refreshOpsToken())) res = await send();
  } catch {
    throw new Error(LOAD_FAILED);
  }
  if (res.status === 403) throw new Error(NO_ACCESS);
  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw new Error(res.status < 500 && problem.detail ? problem.detail : LOAD_FAILED);
  }
  return (await res.json().catch(() => undefined)) as T;
}

const list = <T>(data: T[] | { items?: T[] }): T[] => (Array.isArray(data) ? data : (data?.items ?? []));
const query = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value && value !== 'all') q.set(key, value);
  return q.size ? `?${q}` : '';
};
const id = encodeURIComponent;

export const opsApi = {
  // ---- Tenants Directory ----
  listTenants: () => call<TenantSummary[]>(`${ORG_API_BASE}/ops/tenants`).then(list),

  // ---- KYB Verification Queue ----
  listKybQueue: (status?: string) => call<KybQueueItem[]>(`${ORG_API_BASE}/ops/kyb${query({ status })}`).then(list),
  decideKyb: (kybId: string, decision: 'verified' | 'rejected', rejectionReason?: string) =>
    call<void>(`${ORG_API_BASE}/ops/kyb/${id(kybId)}/decide`, 'POST', { status: decision, rejectionReason }),

  // ---- Student Verification Queue ----
  listStudentQueue: (status?: string) => call<StudentVerification[]>(`${IDENTITY_API_BASE}/ops/students${query({ status })}`).then(list),
  decideStudent: (studentId: string, decision: 'approved' | 'rejected' | 'senior_escalated', rejectionReason?: string) =>
    call<StudentVerification>(`${IDENTITY_API_BASE}/ops/students/${id(studentId)}/decide`, 'POST', { decision, rejectionReason }),

  // ---- NFC Physical Fulfilment Orders ----
  listNfcOrders: (status?: string) => call<NfcFulfilmentOrder[]>(`${PAYMENTS_API_BASE}/ops/nfc-orders${query({ status })}`).then(list),
  recordNfcQc: (orderId: string, qc: { visualInspection: boolean; nfcChipRead: boolean; qrScanTest: boolean; notes?: string }) =>
    call<void>(`${PAYMENTS_API_BASE}/ops/nfc-orders/${id(orderId)}/qc`, 'POST', qc),
  dispatchNfcOrder: (orderId: string, dispatch: { courier: string; trackingNumber: string; awbUrl?: string }) =>
    call<void>(`${PAYMENTS_API_BASE}/ops/nfc-orders/${id(orderId)}/dispatch`, 'POST', dispatch),

  // ---- Notifications Delivery Logs ----
  offChannels: () =>
    call<{ offChannels?: string[] }>(`${NOTIFICATIONS_API_BASE}/ops/notifications/delivery-logs?limit=1`).then((r) => r.offChannels ?? []),
  listDeliveryLogs: (params: { status?: string; channel?: string } = {}) =>
    call<{ items: AdminDeliveryLog[] }>(`${NOTIFICATIONS_API_BASE}/ops/notifications/delivery-logs${query(params)}`).then(list),
  retryPendingDeliveries: () => call<{ retriedCount: number }>(`${NOTIFICATIONS_API_BASE}/ops/notifications/delivery-logs/retry`, 'POST'),

  // ---- Feature Flags ----
  listFeatureFlags: () => call<FeatureFlagItem[]>(`${IDENTITY_API_BASE}/ops/flags`).then(list),
  setFeatureFlag: (key: string, data: { description?: string; enabled: boolean; allowedTenants?: string[]; rolloutPercentage?: number }) =>
    call<void>(`${IDENTITY_API_BASE}/ops/flags/${id(key)}`, 'PUT', data),

  // ---- Support access ----
  listSupportRequests: () => call<{ items: SupportRequestItem[] }>(`${IDENTITY_API_BASE}/ops/support-requests`).then(list),
  requestSupportAccess: (tenantId: string, reason: string) => call<void>(`${IDENTITY_API_BASE}/ops/support-requests`, 'POST', { tenantId, reason }),
  startSupportSession: (consentTicket: string) => call<{ accessToken: string }>(`${IDENTITY_API_BASE}/ops/impersonate`, 'POST', { consentTicket }),
  endSupportSession: (sessionId: string) => call<void>(`${IDENTITY_API_BASE}/ops/impersonate/${id(sessionId)}/terminate`, 'POST'),
};
