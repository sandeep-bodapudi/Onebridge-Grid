'use client';

import React, { useState } from 'react';
import { OpsGuard } from './ops-guard';
import type { OpsSession } from './types';
import { opsApi } from './ops-api';
import { useOpsList, errorText } from './use-ops-data';
import { LoadError } from './LoadError';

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

export function KybQueueView({ session }: { session?: OpsSession }) {
  return (
    <OpsGuard session={session} requiredRole="ops_reviewer">
      <KybQueueBody />
    </OpsGuard>
  );
}

function KybQueueBody() {
  const [selectedItem, setSelectedItem] = useState<KybQueueItem | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [rejectionModalItem, setRejectionModalItem] = useState<KybQueueItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { items: queue, setItems: setQueue, error, reload } = useOpsList(() => opsApi.listKybQueue(filterStatus), [filterStatus]);

  const filteredQueue = queue.filter((item) => {
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const handleVerify = async (id: string) => {
    const target = queue.find((item) => item.id === id);
    try {
      await opsApi.decideKyb(id, 'verified');
    } catch (err) {
      setFeedback(errorText(err));
      return;
    }
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'verified',
              decidedAt: new Date().toISOString(),
            }
          : item
      )
    );
    if (target) {
      setFeedback(`Approved business verification for ${target.legalBusinessName}`);
    }
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const handleRejectConfirm = async () => {
    if (!rejectionModalItem || !rejectionReason.trim()) return;

    try {
      await opsApi.decideKyb(rejectionModalItem.id, 'rejected', rejectionReason.trim());
    } catch (err) {
      setFeedback(errorText(err));
      return;
    }
    setQueue((prev) =>
      prev.map((item) =>
        item.id === rejectionModalItem.id
          ? {
              ...item,
              status: 'rejected',
              rejectionReason: rejectionReason.trim(),
              decidedAt: new Date().toISOString(),
            }
          : item
      )
    );

    setFeedback(`Rejected business verification for ${rejectionModalItem.legalBusinessName}`);
    setRejectionModalItem(null);
    setRejectionReason('');
    if (selectedItem?.id === rejectionModalItem.id) setSelectedItem(null);
  };

  return (
    <>
      <LoadError message={error} onRetry={reload} />
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">Business verification</h1>
            <p className="text-xs text-muted mt-1">
              Check each company’s legal name, GSTIN and PAN against the GST portal, then approve or reject.
            </p>
          </div>
        </div>

        {feedback && (
          <div className="p-3 bg-status-won-bg border border-line-strong rounded-xl text-status-won-text text-xs">
            {feedback}
          </div>
        )}

        <div className="flex items-center gap-3 border-b border-line pb-3 text-xs">
          <label htmlFor="kyb-status-select" className="sr-only">Filter by status</label>
          <select
            id="kyb-status-select"
            role="combobox"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-surface border border-line-strong text-ink rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-ink min-h-[44px]"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-ink">
              <thead className="bg-page text-muted uppercase tracking-wider font-semibold border-b border-line">
                <tr>
                  <th className="py-3 px-4">Entity Legal Name</th>
                  <th className="py-3 px-4">PAN</th>
                  <th className="py-3 px-4">GSTIN</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-selected transition-colors">
                    <td className="py-3 px-4 font-semibold text-ink">
                      <div>{item.legalBusinessName}</div>
                      {item.tradeName && <div className="text-xs text-muted">{item.tradeName}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono">{item.pan}</td>
                    <td className="py-3 px-4 font-mono">{item.gstin}</td>
                    <td className="py-3 px-4 text-muted">
                      {item.registeredAddress.city}, {item.registeredAddress.state}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                          item.status === 'verified'
                            ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                            : item.status === 'rejected'
                            ? 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                            : 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-selected text-ink hover:bg-selected font-semibold"
                      >
                        Review
                      </button>
                      {item.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleVerify(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-status-won-bg hover:bg-status-won-bg text-ink font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectionModalItem(item)}
                            className="px-3 py-1.5 rounded-lg bg-status-lost-bg hover:bg-status-lost-bg text-status-lost-text font-semibold"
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
          <div className="fixed inset-0 bg-ink/50 z-50 flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Check this company" className="bg-surface border border-line rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-ink">Check this company</h2>
              <div className="space-y-2 text-xs text-ink">
                <p><span className="text-muted">Legal name:</span> {selectedItem.legalBusinessName}</p>
                <p><span className="text-muted">Trade name:</span> {selectedItem.tradeName || 'None'}</p>
                <p><span className="text-muted">PAN:</span> {selectedItem.pan}</p>
                <p>
                  <span className="text-muted">GSTIN:</span> {selectedItem.gstin}{' '}
                  <a href="https://services.gst.gov.in/services/searchtp" target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                    Check on the GST portal
                  </a>
                </p>
                <p>
                  <span className="text-muted">Address:</span> {selectedItem.registeredAddress.line1},{' '}
                  {selectedItem.registeredAddress.city}, {selectedItem.registeredAddress.state} -{' '}
                  {selectedItem.registeredAddress.pincode}
                </p>
                <p><span className="text-muted">Status:</span> {selectedItem.status}</p>
                {selectedItem.rejectionReason && (
                  <p className="text-status-lost-text">
                    <span className="text-muted">Reason for rejection:</span> {selectedItem.rejectionReason}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 rounded-xl bg-selected text-ink hover:bg-selected text-xs font-semibold"
                >
                  Close
                </button>
                {selectedItem.status === 'pending' && (
                  <button
                    onClick={() => handleVerify(selectedItem.id)}
                    className="px-4 py-2 rounded-xl bg-status-won-bg hover:bg-status-won-bg text-ink text-xs font-bold"
                  >
                    Approve and give the Verified badge
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Rejection reason modal */}
        {rejectionModalItem && (
          <div className="fixed inset-0 bg-ink/50 z-50 flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Reject this company" className="bg-surface border border-line rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-status-lost-text">Reject this company</h2>
              <p className="text-xs text-muted">
                Say why {rejectionModalItem.legalBusinessName} cannot be verified. The company owner will see this reason.
              </p>
              <textarea
                aria-label="Reason for rejection"
                required
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="For example: the address does not match the GST portal"
                className="w-full bg-page border border-line text-xs text-ink rounded-lg p-2.5"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setRejectionModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-selected text-ink text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!rejectionReason.trim()}
                  onClick={handleRejectConfirm}
                  className="px-4 py-2 rounded-xl bg-status-lost-bg text-ink font-bold text-xs disabled:opacity-50"
                >
                  Reject and send reason
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

