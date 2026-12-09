'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import { opsApi } from '../../src/ops-api';
import { useOpsList, errorText } from '../../src/use-ops-data';
import { LoadError } from '../../src/LoadError';

export interface NfcFulfilmentOrderItem {
  cardId: string;
  seatId: string;
  material: 'pvc' | 'wood' | 'metal';
  family: 'small_business' | 'medium_employee' | 'owner_leadership';
  proofHash: string;
}

export interface NfcFulfilmentOrder {
  id: string;
  orderNumber: string;
  tenantName: string;
  items: NfcFulfilmentOrderItem[];
  status: 'proof_approved' | 'printing' | 'encoding' | 'qc' | 'dispatched' | 'delivered';
  vendor?: {
    vendorName: string;
    assignedAt: string;
    notes?: string;
  };
  qc?: {
    checkedBy: string;
    passed: boolean;
    visualInspection: boolean;
    nfcChipRead: boolean;
    qrScanTest: boolean;
  };
  tracking?: {
    courier: string;
    trackingNumber: string;
    awbUrl?: string;
  };
  shippingAddress: {
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    recipientName: string;
  };
  createdAt: string;
}

function NfcFulfilmentBody() {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { items: orders, setItems: setOrders, error, reload } = useOpsList(() => opsApi.listNfcOrders(statusFilter), [statusFilter]);

  // QC modal state
  const [qcModalOrder, setQcModalOrder] = useState<NfcFulfilmentOrder | null>(null);
  const [visualInspection, setVisualInspection] = useState(true);
  const [nfcChipRead, setNfcChipRead] = useState(true);
  const [qrScanTest, setQrScanTest] = useState(true);

  // Dispatch modal state
  const [dispatchModalOrder, setDispatchModalOrder] = useState<NfcFulfilmentOrder | null>(null);
  const [courier, setCourier] = useState('Blue Dart');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [awbUrl, setAwbUrl] = useState('');

  // NDEF Export modal
  const [exportModalOrder, setExportModalOrder] = useState<NfcFulfilmentOrder | null>(null);

  const [message, setMessage] = useState<string | null>(null);

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'all') return true;
    return o.status === statusFilter;
  });

  const handleSaveQc = async () => {
    if (!qcModalOrder) return;
    const passed = visualInspection && nfcChipRead && qrScanTest;
    try {
      await opsApi.recordNfcQc(qcModalOrder.id, { visualInspection, nfcChipRead, qrScanTest });
    } catch (err) {
      setMessage(errorText(err));
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === qcModalOrder.id
          ? {
              ...o,
              qc: {
                checkedBy: 'you',
                passed,
                visualInspection,
                nfcChipRead,
                qrScanTest,
              },
              status: passed ? 'qc' : o.status,
            }
          : o
      )
    );
    setMessage(
      passed
        ? `QC passed for ${qcModalOrder.orderNumber}. Ready for dispatch.`
        : `QC failed for ${qcModalOrder.orderNumber}. Re-encoding or re-print required.`
    );
    setQcModalOrder(null);
  };

  const handleDispatch = async () => {
    if (!dispatchModalOrder || !trackingNumber.trim()) return;
    try {
      await opsApi.dispatchNfcOrder(dispatchModalOrder.id, {
        courier,
        trackingNumber: trackingNumber.trim(),
        awbUrl: awbUrl.trim() || undefined,
      });
    } catch (err) {
      setMessage(errorText(err));
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === dispatchModalOrder.id
          ? {
              ...o,
              status: 'dispatched' as const,
              tracking: {
                courier,
                trackingNumber: trackingNumber.trim(),
                awbUrl: awbUrl.trim() || undefined,
              },
            }
          : o
      )
    );
    setMessage(`Dispatched order ${dispatchModalOrder.orderNumber} via ${courier} (${trackingNumber.trim()}).`);
    setDispatchModalOrder(null);
    setTrackingNumber('');
    setAwbUrl('');
  };

  return (
    <>
      <LoadError message={error} onRetry={reload} />
      <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">NFC Fulfilment Queue</h1>
          <p className="text-xs text-muted mt-1">
            Manage print vendors, export batch NDEF encoding payloads, execute QC checklists, and dispatch couriers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-surface border border-line-strong rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-ink"
          >
            <option value="all">All Statuses</option>
            <option value="printing">In Print</option>
            <option value="qc">Ready for Dispatch (QC Passed)</option>
            <option value="dispatched">Dispatched</option>
            <option value="delivered">Delivered</option>
          </select>
        </div>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-status-won-bg border border-line-strong text-status-won-text text-xs flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-status-won-text font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-ink">
            <thead className="bg-surface text-muted uppercase text-xs tracking-wider border-b border-line">
              <tr>
                <th className="px-5 py-3.5">Order / Company</th>
                <th className="px-5 py-3.5">Units &amp; Material</th>
                <th className="px-5 py-3.5">Recipient &amp; Destination</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Vendor / Tracking</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    {error ? null : 'No NFC orders in queue for this status.'}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-selected transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-ink font-mono">{order.orderNumber}</div>
                      <div className="text-xs text-muted">{order.tenantName}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div>
                        {order.items.length} card{order.items.length > 1 ? 's' : ''}
                      </div>
                      <div className="text-xs text-muted uppercase">
                        {Array.from(new Set(order.items.map((i) => i.material))).join(', ')}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-ink">{order.shippingAddress.recipientName}</div>
                      <div className="text-xs text-muted">
                        {order.shippingAddress.city}, {order.shippingAddress.state}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                          order.status === 'dispatched'
                            ? 'bg-blue-950/80 text-blue-300 border border-blue-800/60'
                            : order.status === 'qc'
                            ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                            : order.status === 'printing'
                            ? 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                            : 'bg-selected text-muted'
                        }`}
                      >
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      {order.tracking ? (
                        <div>
                          <span className="font-semibold">{order.tracking.courier}: </span>
                          <span className="font-mono">{order.tracking.trackingNumber}</span>
                        </div>
                      ) : order.vendor ? (
                        <div className="text-muted">Assigned: {order.vendor.vendorName}</div>
                      ) : (
                        <span className="text-muted">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <button
                        onClick={() => setExportModalOrder(order)}
                        className="px-2.5 py-1.5 rounded-lg bg-selected hover:bg-selected text-ink text-xs border border-line-strong"
                      >
                        NDEF
                      </button>
                      {order.status === 'printing' && (
                        <button
                          onClick={() => {
                            setQcModalOrder(order);
                            setVisualInspection(true);
                            setNfcChipRead(true);
                            setQrScanTest(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-selected hover:bg-selected text-ink text-xs font-semibold border border-line-strong"
                        >
                          QC Checklist
                        </button>
                      )}
                      {order.status === 'qc' && (
                        <button
                          onClick={() => {
                            setDispatchModalOrder(order);
                            setTrackingNumber('');
                            setAwbUrl('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-action text-on-action text-xs font-bold shadow-sm"
                        >
                          Dispatch
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QC Modal */}
      {qcModalOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-line-strong rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h2 className="text-base font-bold text-ink">
              Quality Control Checklist — {qcModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-muted">
              Every physical card must pass all three inspections before courier dispatch is authorised.
            </p>

            <div className="space-y-3 bg-surface p-4 rounded-xl border border-line text-xs">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visualInspection}
                  onChange={(e) => setVisualInspection(e.target.checked)}
                  className="rounded text-ink focus:ring-action"
                />
                <span>1. Visual inspection: 300 DPI print clarity, bleed trim $90 \times 54$ mm, contrast pass</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nfcChipRead}
                  onChange={(e) => setNfcChipRead(e.target.checked)}
                  className="rounded text-ink focus:ring-action"
                />
                <span>2. NFC Chip read &amp; NDEF URI verification (NTAG213/215 read test)</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qrScanTest}
                  onChange={(e) => setQrScanTest(e.target.checked)}
                  className="rounded text-ink focus:ring-action"
                />
                <span>3. High-density 2D QR camera scanner test (&ge;20 mm size verified)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                onClick={() => setQcModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-selected text-ink text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveQc}
                className="px-5 py-2.5 rounded-lg bg-action text-on-action font-bold text-xs shadow-sm hover:brightness-105"
              >
                Record QC Results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchModalOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-line-strong rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-base font-bold text-ink">
              Courier Dispatch — {dispatchModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-muted">
              Recipient: {dispatchModalOrder.shippingAddress.recipientName},{' '}
              {dispatchModalOrder.shippingAddress.city}
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-muted block mb-1">Courier Partner</label>
                <select
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="w-full bg-surface border border-line-strong rounded-xl p-2.5 text-xs text-ink focus:outline-none focus:border-ink"
                >
                  <option value="Blue Dart">Blue Dart</option>
                  <option value="Delhivery">Delhivery</option>
                  <option value="DTDC">DTDC</option>
                  <option value="India Post Speed Post">India Post Speed Post</option>
                </select>
              </div>

              <div>
                <label className="text-muted block mb-1">AWB / Tracking Number</label>
                <input
                  type="text"
                  placeholder="e.g. BLUEDART-12345678"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="w-full bg-surface border border-line-strong rounded-xl p-2.5 text-xs text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div>
                <label className="text-muted block mb-1">Tracking URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://track.courier.com/..."
                  value={awbUrl}
                  onChange={(e) => setAwbUrl(e.target.value)}
                  className="w-full bg-surface border border-line-strong rounded-xl p-2.5 text-xs text-ink focus:outline-none focus:border-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <button
                onClick={() => setDispatchModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-selected text-ink text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleDispatch}
                disabled={!trackingNumber.trim()}
                className="px-5 py-2.5 rounded-lg bg-action disabled:opacity-50 text-on-action font-bold text-xs shadow-sm hover:brightness-105"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NDEF Export Modal */}
      {exportModalOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-line-strong rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-bold text-ink">
                NDEF Chip Encoding Batch — {exportModalOrder.orderNumber}
              </h2>
              <button
                onClick={() => setExportModalOrder(null)}
                className="text-muted hover:text-ink text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="bg-surface p-3 rounded-xl border border-line max-h-60 overflow-y-auto space-y-2 font-mono text-xs">
              {exportModalOrder.items.map((item, idx) => (
                <div key={idx} className="p-2 bg-selected rounded border border-line">
                  <div className="text-ink">Card {idx + 1} ({item.material.toUpperCase()}):</div>
                  <div className="text-muted">NDEF URL: https://obg.in/r/{item.cardId}</div>
                  <div className="text-muted text-xs">Proof SHA-256: {item.proofHash.slice(0, 16)}...</div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setExportModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-selected text-ink text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}

export default function NfcFulfilmentPage() {
  return (
    <OpsGuard requiredRole="fulfilment">
      <NfcFulfilmentBody />
    </OpsGuard>
  );
}
