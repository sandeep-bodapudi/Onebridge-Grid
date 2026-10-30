'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';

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
    submittedAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(), // 26h ago (>24h SLA)
  },
  {
    id: 'kyb-002',
    tenantId: 'tenant-himalaya',
    legalBusinessName: 'Himalayan Organic Teas LLP',
    tradeName: 'Himalaya Brews',
    pan: 'AAACH9876D',
    gstin: '19AAACH9876D1Z2',
    registeredAddress: {
      line1: '12 Hill Cart Road',
      city: 'Darjeeling',
      state: 'West Bengal',
      pincode: '734101',
    },
    status: 'pending',
    submittedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(), // 5h ago
  },
  {
    id: 'kyb-003',
    tenantId: 'tenant-acme',
    legalBusinessName: 'Acme Technologies Private Limited',
    tradeName: 'Acme Tech',
    pan: 'ABCDE1234F',
    gstin: '29ABCDE1234F1Z5',
    registeredAddress: {
      line1: '123 Koramangala 4th Block',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560034',
    },
    status: 'verified',
    submittedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    decidedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    decidedBy: 'ops-lead',
  },
];

function KybQueueBody() {
  const [items, setItems] = useState<KybQueueItem[]>(INITIAL_QUEUE);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('pending');
  const [selectedItem, setSelectedItem] = useState<KybQueueItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const filteredItems = items.filter((item) => {
    if (statusFilter === 'all') return true;
    return item.status === statusFilter;
  });

  const handleApprove = (item: KybQueueItem) => {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: 'verified' as const,
              decidedAt: now,
              decidedBy: 'ops-reviewer',
            }
          : i
      )
    );
    setActionMessage(`Approved KYB verification for ${item.legalBusinessName}. Verified badge issued.`);
    setSelectedItem(null);
  };

  const handleReject = () => {
    if (!selectedItem || !rejectionReason.trim()) return;
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((i) =>
        i.id === selectedItem.id
          ? {
              ...i,
              status: 'rejected' as const,
              decidedAt: now,
              decidedBy: 'ops-reviewer',
              rejectionReason: rejectionReason.trim(),
            }
          : i
      )
    );
    setActionMessage(`Rejected KYB verification for ${selectedItem.legalBusinessName}.`);
    setShowRejectModal(false);
    setSelectedItem(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">KYB Verification Queue</h1>
          <p className="text-xs text-[#a39fa2] mt-1">
            Review corporate entity documents, GSTIN taxpayer profiles, and award verified badges (24h SLA).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'verified' | 'rejected')}
            className="bg-[#171617] border border-[#333133] rounded-xl px-3 py-2 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
          >
            <option value="all">All Submissions</option>
            <option value="pending">Pending Review</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {actionMessage && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            onClick={() => setActionMessage(null)}
            className="text-emerald-400 hover:text-emerald-200 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#d6d2d5]">
            <thead className="bg-[#141314] text-[#a39fa2] uppercase text-[10px] tracking-wider border-b border-[#2d2b2d]">
              <tr>
                <th className="px-5 py-3.5">Company / Legal Name</th>
                <th className="px-5 py-3.5">GSTIN / PAN</th>
                <th className="px-5 py-3.5">State</th>
                <th className="px-5 py-3.5">SLA / Age</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242224]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#807b7f]">
                    No KYB verification requests found for this filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const hoursAgo = Math.floor(
                    (Date.now() - new Date(item.submittedAt).getTime()) / (1000 * 3600)
                  );
                  const isOverSla = item.status === 'pending' && hoursAgo >= 24;

                  return (
                    <tr key={item.id} className="hover:bg-[#201e20] transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-[#f2efe9]">{item.legalBusinessName}</div>
                        {item.tradeName && (
                          <div className="text-[11px] text-[#a39fa2]">Trade: {item.tradeName}</div>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-[11px]">
                        <div>{item.gstin}</div>
                        <div className="text-[#807b7f]">{item.pan}</div>
                      </td>
                      <td className="px-5 py-4">{item.registeredAddress.state}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                            isOverSla
                              ? 'bg-rose-950/80 text-rose-300 border border-rose-800/80'
                              : 'text-[#a39fa2]'
                          }`}
                        >
                          {hoursAgo}h ago {isOverSla && '(Over SLA)'}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                            item.status === 'verified'
                              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                              : item.status === 'rejected'
                              ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60'
                              : 'bg-amber-950/80 text-amber-300 border border-amber-800/60'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="px-3 py-1.5 rounded-lg bg-[#272527] hover:bg-[#333133] text-[#f2efe9] text-xs font-medium border border-[#3e3c3e] transition-colors"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#1c1a1c] border border-[#333133] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-4">
              <div>
                <h2 className="text-base font-bold text-[#f2efe9]">KYB Application Inspection</h2>
                <span className="text-xs text-[#a39fa2] font-mono">ID: {selectedItem.id}</span>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-[#a39fa2] hover:text-[#f2efe9] text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-[#141314] p-4 rounded-xl border border-[#2b292b]">
                <div>
                  <span className="text-[#807b7f] block">Legal Name</span>
                  <span className="font-semibold text-[#f2efe9]">{selectedItem.legalBusinessName}</span>
                </div>
                <div>
                  <span className="text-[#807b7f] block">Trade Name</span>
                  <span className="font-semibold text-[#f2efe9]">{selectedItem.tradeName || '—'}</span>
                </div>
                <div>
                  <span className="text-[#807b7f] block">GSTIN</span>
                  <span className="font-mono font-semibold text-[#f2efe9]">{selectedItem.gstin}</span>
                </div>
                <div>
                  <span className="text-[#807b7f] block">PAN</span>
                  <span className="font-mono font-semibold text-[#f2efe9]">{selectedItem.pan}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[#807b7f] block">Registered Address</span>
                  <span className="text-[#d6d2d5]">
                    {selectedItem.registeredAddress.line1}, {selectedItem.registeredAddress.city},{' '}
                    {selectedItem.registeredAddress.state} - {selectedItem.registeredAddress.pincode}
                  </span>
                </div>
              </div>

              {selectedItem.status === 'rejected' && selectedItem.rejectionReason && (
                <div className="p-3 bg-rose-950/40 border border-rose-900/60 rounded-xl text-rose-300">
                  <span className="font-semibold block">Rejection Reason:</span>
                  <span>{selectedItem.rejectionReason}</span>
                </div>
              )}
            </div>

            {selectedItem.status === 'pending' ? (
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#2d2b2d]">
                <button
                  onClick={() => setShowRejectModal(true)}
                  className="px-4 py-2.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-800 text-rose-200 text-xs font-semibold min-h-[44px]"
                >
                  Reject Application
                </button>
                <button
                  onClick={() => handleApprove(selectedItem)}
                  className="px-5 py-2.5 rounded-lg bg-[#f37021] text-[#131213] hover:brightness-105 font-bold text-xs min-h-[44px] shadow-sm transition-all"
                >
                  Approve &amp; Issue Verified Badge
                </button>
              </div>
            ) : (
              <div className="flex justify-end pt-4 border-t border-[#2d2b2d]">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 rounded-lg bg-[#272527] text-[#f2efe9] text-xs font-medium"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Prompt */}
      {showRejectModal && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#1c1a1c] border border-rose-900/80 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-300">Reject KYB Application</h3>
            <p className="text-xs text-[#a39fa2]">
              Please state why this application is rejected. This reason will be communicated to the customer.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. GSTIN certificate mismatch or address document illegible..."
              className="w-full bg-[#141314] border border-[#333133] rounded-xl p-3 text-xs text-[#f2efe9] focus:outline-none focus:border-rose-500"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 rounded-lg bg-[#272527] text-[#f2efe9] text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectionReason.trim()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const DEFAULT_OPS_SESSION = {
  personId: 'ops-admin-1',
  name: 'Sandeep Bodapudi',
  email: 'admin@onebridge.in',
  platformRoles: ['ops_reviewer' as const],
  mfaVerified: true,
};

export default function KybPage({ session = DEFAULT_OPS_SESSION }: { session?: typeof DEFAULT_OPS_SESSION }) {
  return (
    <OpsGuard session={session} requiredRole="ops_reviewer">
      <KybQueueBody />
    </OpsGuard>
  );
}
