import type { TenantSummary } from './types';
import type { KybQueueItem } from './KybQueueView';
import type { StudentVerification } from '@onebridge/api-contracts';
import type { NfcFulfilmentOrder } from '../app/nfc/page';
import type { AdminDeliveryLog } from '../app/notifications/page';
import type { FeatureFlagItem } from './FeatureFlagsView';

const ORG_API_BASE = process.env.NEXT_PUBLIC_ORG_API_URL || 'http://localhost:4002';
const IDENTITY_API_BASE = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:4001';
const PAYMENTS_API_BASE = process.env.NEXT_PUBLIC_PAYMENTS_API_URL || 'http://localhost:4010';
const NOTIFICATIONS_API_BASE = process.env.NEXT_PUBLIC_NOTIFICATIONS_API_URL || 'http://localhost:4007';

export const opsApi = {
  // ---- Tenants Directory ----
  async listTenants(): Promise<TenantSummary[]> {
    try {
      const res = await fetch(`${ORG_API_BASE}/ops/tenants`, { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as TenantSummary[];
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live tenants, using fallback', e);
    }
    return [];
  },

  // ---- KYB Verification Queue ----
  async listKybQueue(status?: string): Promise<KybQueueItem[]> {
    try {
      const url = status && status !== 'all' ? `${ORG_API_BASE}/ops/kyb?status=${encodeURIComponent(status)}` : `${ORG_API_BASE}/ops/kyb`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as KybQueueItem[];
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live KYB queue, using fallback', e);
    }
    return [];
  },

  async decideKyb(id: string, decision: 'verified' | 'rejected', rejectionReason?: string, reviewer = 'ops_reviewer'): Promise<boolean> {
    try {
      const res = await fetch(`${ORG_API_BASE}/ops/kyb/${encodeURIComponent(id)}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: decision,
          rejectionReason,
          reviewer,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // ---- Student Verification Queue ----
  async listStudentQueue(filter?: string): Promise<StudentVerification[]> {
    try {
      const url = filter && filter !== 'all' ? `${IDENTITY_API_BASE}/ops/students?status=${encodeURIComponent(filter)}` : `${IDENTITY_API_BASE}/ops/students`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as StudentVerification[];
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live student queue, using fallback', e);
    }
    return [];
  },

  async decideStudent(
    id: string,
    decision: 'approved' | 'rejected' | 'senior_escalated',
    rejectionReason?: string,
    reviewerPersonId = 'ops-admin-1'
  ): Promise<boolean> {
    try {
      const res = await fetch(`${IDENTITY_API_BASE}/ops/students/${encodeURIComponent(id)}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-reviewer-person-id': reviewerPersonId,
        },
        body: JSON.stringify({
          decision,
          rejectionReason,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // ---- NFC Physical Fulfilment Orders ----
  async listNfcOrders(status?: string): Promise<NfcFulfilmentOrder[]> {
    try {
      const url = status && status !== 'all' ? `${PAYMENTS_API_BASE}/ops/nfc-orders?status=${encodeURIComponent(status)}` : `${PAYMENTS_API_BASE}/ops/nfc-orders`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data.items || []);
        return items as NfcFulfilmentOrder[];
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live NFC orders, using fallback', e);
    }
    return [];
  },

  async assignNfcVendor(id: string, vendorName: string, notes?: string): Promise<boolean> {
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}/ops/nfc-orders/${encodeURIComponent(id)}/assign-vendor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorName, notes }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async recordNfcQc(
    id: string,
    qcData: {
      checkedBy: string;
      visualInspection: boolean;
      nfcChipRead: boolean;
      qrScanTest: boolean;
      notes?: string;
    }
  ): Promise<boolean> {
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}/ops/nfc-orders/${encodeURIComponent(id)}/qc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(qcData),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async dispatchNfcOrder(
    id: string,
    dispatchData: {
      courier: string;
      trackingNumber: string;
      awbUrl?: string;
      dispatchedBy: string;
    }
  ): Promise<boolean> {
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}/ops/nfc-orders/${encodeURIComponent(id)}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dispatchData),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async markNfcDelivered(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}/ops/nfc-orders/${encodeURIComponent(id)}/delivered`, {
        method: 'POST',
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // ---- Notifications Delivery Logs ----
  async listDeliveryLogs(params?: {
    status?: string;
    channel?: string;
    tenantId?: string;
  }): Promise<{ items: AdminDeliveryLog[]; total: number }> {
    try {
      const query = new URLSearchParams();
      if (params?.status && params.status !== 'all') query.set('status', params.status);
      if (params?.channel && params.channel !== 'all') query.set('channel', params.channel);
      if (params?.tenantId) query.set('tenantId', params.tenantId);

      const qs = query.toString();
      const url = `${NOTIFICATIONS_API_BASE}/ops/notifications/delivery-logs${qs ? `?${qs}` : ''}`;
      const res = await fetch(url, {
        cache: 'no-store',
        headers: {
          'x-role': 'ops_reviewer',
        },
      });
      if (res.ok) {
        const data = await res.json();
        return {
          items: data.items || [],
          total: data.total || 0,
        };
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live delivery logs, using fallback', e);
    }
    return { items: [], total: 0 };
  },

  async retryPendingDeliveries(): Promise<{ retriedCount: number }> {
    try {
      const res = await fetch(`${NOTIFICATIONS_API_BASE}/ops/notifications/delivery-logs/retry`, {
        method: 'POST',
        headers: {
          'x-role': 'ops_reviewer',
        },
      });
      if (res.ok) {
        return (await res.json()) as { retriedCount: number };
      }
    } catch (e) {
      console.warn('[opsApi] Could not retry deliveries', e);
    }
    return { retriedCount: 0 };
  },

  // ---- Feature Flags ----
  async listFeatureFlags(): Promise<FeatureFlagItem[]> {
    try {
      const res = await fetch(`${IDENTITY_API_BASE}/ops/flags`, { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as FeatureFlagItem[];
      }
    } catch (e) {
      console.warn('[opsApi] Could not fetch live flags, using fallback', e);
    }
    return [];
  },

  async setFeatureFlag(
    key: string,
    data: {
      description?: string;
      enabled: boolean;
      allowedTenants?: string[];
      rolloutPercentage?: number;
      updatedBy?: string;
    }
  ): Promise<boolean> {
    try {
      const res = await fetch(`${IDENTITY_API_BASE}/ops/flags/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.ok;
    } catch {
      return false;
    }
  },
};

