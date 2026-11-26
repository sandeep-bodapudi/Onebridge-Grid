'use client';

import React, { useState, useEffect } from 'react';
import { OpsGuard } from './ops-guard';
import type { OpsSession } from './types';
import { opsApi } from './ops-api';

export interface KybQueueItem {
  id: string;
  tenantId: string;
  legalBusinessName: string;
  tradeName?: string;
  pan: string;
  gstin: string;
  registeredAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  status: 'pending' | 'verified' | 'rejected';
  submittedAt: string;
  decidedAt?: string;
  decidedBy?: string;
  rejectionReason?: string;
}

const INITIAL_QUEUE: KybQueueItem[] = [
  {
    id: 'kyb-001',
    tenantId: 'tenant-bharat',
    legalBusinessName: 'Bharat Logistics & Express Private Limited',
    tradeName: 'Bharat Express',
    pan: 'AABCB1234F',
    gstin: '27AABCB1234F1Z8',
    registeredAddress: {
      line1: 'Plot 42, MIDC Industrial Area, Andheri East',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400093',
    },
    status: 'pending',
    submittedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: 'kyb-002',
    tenantId: 'tenant-acme',
    legalBusinessName: 'Acme Technologies Private Limited',
    tradeName: 'Acme Tech',
    pan: 'AACFA9876K',
    gstin: '24AACFA9876K1Z2',
    registeredAddress: {
      line1: 'Survey 112, GIDC Industrial Estate',
      city: 'Vadodara',
      state: 'Gujarat',
      pincode: '390010',
    },
    status: 'verified',
    submittedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
];

const DEFAULT_OPS_SESSION: OpsSession = {
  personId: 'ops-admin-1',
  name: 'Sandeep Bodapudi',
  email: 'admin@onebridge.in',
  platformRoles: ['ops_reviewer'],
  mfaVerified: true,
};

export function KybQueueView({ session = DEFAULT_OPS_SESSION }: { session?: OpsSession }) {
  const [queue, setQueue] = useState<KybQueueItem[]>(INITIAL_QUEUE);
  const [selectedItem, setSelectedItem] = useState<KybQueueItem | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [rejectionModalItem, setRejectionModalItem] = useState<KybQueueItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [_isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    opsApi.listKybQueue(filterStatus)
      .then((data) => {
        if (active && data && data.length > 0) {
          setQueue(data);
        }
      })
      .catch((e) => console.error('[KybQueueView] Error fetching KYB queue', e))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterStatus]);

  const filteredQueue = queue.filter((item) => {
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const handleVerify = (id: string) => {
    const target = queue.find((item) => item.id === id);
    void opsApi.decideKyb(id, 'verified', undefined, session?.personId);
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'verified',
              decidedAt: new Date().toISOString(),
              decidedBy: session?.personId || 'ops_reviewer',
            }
          : item
      )
    );
    if (target) {
      setFeedback(`Approved KYB verification for ${target.legalBusinessName}`);
    }
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const handleRejectConfirm = () => {
    if (!rejectionModalItem || !rejectionReason.trim()) return;

    void opsApi.decideKyb(rejectionModalItem.id, 'rejected', rejectionReason.trim(), session?.personId);
    setQueue((prev) =>
      prev.map((item) =>
        item.id === rejectionModalItem.id
          ? {
              ...item,
              status: 'rejected',
              rejectionReason: rejectionReason.trim(),
              decidedAt: new Date().toISOString(),
              decidedBy: session?.personId || 'ops_reviewer',
            }
          : item
      )
    );

    setFeedback(`Rejected KYB application for ${rejectionModalItem.legalBusinessName}`);
    setRejectionModalItem(null);
    setRejectionReason('');
    if (selectedItem?.id === rejectionModalItem.id) setSelectedItem(null);
  };

  return (
    <OpsGuard session={session} requiredRole="ops_reviewer">
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#f2efe9] tracking-tight">KYB Verification Queue</h1>
            <p className="text-xs text-[#a39fa2] mt-1">
              Review corporate legal identity documentation, match MCA/GSTIN records, and grant verified status.
            </p>
          </div>
        </div>

        {feedback && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs">
            {feedback}
          </div>
        )}

        <div className="flex items-center gap-3 border-b border-[#2d2b2d] pb-3 text-xs">
          <label htmlFor="kyb-status-select" className="sr-only">Filter by status</label>
          <select
            id="kyb-status-select"
            role="combobox"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[#1f1d1f] border border-[#3e3c3e] text-[#f2efe9] rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#f37021] min-h-[44px]"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#d6d2d5]">
              <thead className="bg-[#131213] text-[#736f73] uppercase tracking-wider font-semibold border-b border-[#2d2b2d]">
                <tr>
                  <th className="py-3 px-4">Entity Legal Name</th>
                  <th className="py-3 px-4">PAN</th>
                  <th className="py-3 px-4">GSTIN</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2b2d]">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-[#201e20] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#f2efe9]">
                      <div>{item.legalBusinessName}</div>
                      {item.tradeName && <div className="text-[11px] text-[#736f73]">{item.tradeName}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono">{item.pan}</td>
                    <td className="py-3 px-4 font-mono">{item.gstin}</td>
                    <td className="py-3 px-4 text-[#a39fa2]">
                      {item.registeredAddress.city}, {item.registeredAddress.state}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          item.status === 'verified'
                            ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/30'
                            : item.status === 'rejected'
                            ? 'bg-rose-950/70 text-rose-400 border border-rose-500/30'
                            : 'bg-amber-950/70 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30] font-semibold"
                      >
                        Review
                      </button>
                      {item.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleVerify(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectionModalItem(item)}
                            className="px-3 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-rose-200 font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal for inspection */}
        {selectedItem && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-[#f2efe9]">KYB Application Inspection</h2>
              <div className="space-y-2 text-xs text-[#d6d2d5]">
                <p><span className="text-[#736f73]">Legal Entity:</span> {selectedItem.legalBusinessName}</p>
                <p><span className="text-[#736f73]">Trade Name:</span> {selectedItem.tradeName || 'None'}</p>
                <p><span className="text-[#736f73]">PAN:</span> {selectedItem.pan}</p>
                <p><span className="text-[#736f73]">GSTIN:</span> {selectedItem.gstin}</p>
                <p>
                  <span className="text-[#736f73]">Address:</span> {selectedItem.registeredAddress.line1},{' '}
                  {selectedItem.registeredAddress.city}, {selectedItem.registeredAddress.state} -{' '}
                  {selectedItem.registeredAddress.pincode}
                </p>
                <p><span className="text-[#736f73]">Status:</span> {selectedItem.status}</p>
                {selectedItem.rejectionReason && (
                  <p className="text-rose-400">
                    <span className="text-[#736f73]">Rejection Reason:</span> {selectedItem.rejectionReason}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#2d2b2d]">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 rounded-xl bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30] text-xs font-semibold"
                >
                  Close
                </button>
                {selectedItem.status === 'pending' && (
                  <button
                    onClick={() => handleVerify(selectedItem.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold"
                  >
                    Approve & Issue Verified Badge
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Rejection reason modal */}
        {rejectionModalItem && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-rose-400">Reject KYB Application</h2>
              <p className="text-xs text-[#a39fa2]">
                Specify why {rejectionModalItem.legalBusinessName} cannot be verified. This will be visible to the tenant owner.
              </p>
              <textarea
                required
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Registered address does not match GST portal record..."
                className="w-full bg-[#131213] border border-[#2d2b2d] text-xs text-[#f2efe9] rounded-lg p-2.5"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-[#2d2b2d]">
                <button
                  type="button"
                  onClick={() => setRejectionModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-[#252325] text-[#d6d2d5] text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!rejectionReason.trim()}
                  onClick={handleRejectConfirm}
                  className="px-4 py-2 rounded-xl bg-rose-700 text-white font-bold text-xs disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </OpsGuard>
  );
}

