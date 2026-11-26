'use client';

import React, { useState, useEffect } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import { opsApi } from '../../src/ops-api';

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

const INITIAL_NFC_ORDERS: NfcFulfilmentOrder[] = [
  {
    id: 'ord-101',
    orderNumber: 'OB-NFC-2627-00018',
    tenantName: 'Acme Technologies Pvt Ltd',
    items: [
      {
        cardId: 'card-101',
        seatId: 'seat-101',
        material: 'pvc',
        family: 'small_business',
        proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
      {
        cardId: 'card-102',
        seatId: 'seat-102',
        material: 'wood',
        family: 'owner_leadership',
        proofHash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb',
      },
    ],
    status: 'printing',
    vendor: {
      vendorName: 'PrintHub India',
      assignedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    },
    shippingAddress: {
      line1: '123 Koramangala 4th Block',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560034',
      recipientName: 'Sandeep Bodapudi',
    },
    createdAt: new Date(Date.now() - 20 * 3600 * 1000).toISOString(),
  },
  {
    id: 'ord-102',
    orderNumber: 'OB-NFC-2627-00019',
    tenantName: 'Bharat Logistics & Express',
    items: [
      {
        cardId: 'card-201',
        seatId: 'seat-201',
        material: 'metal',
        family: 'owner_leadership',
        proofHash: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce',
      },
    ],
    status: 'qc',
    vendor: {
      vendorName: 'LaserTech Bangalore',
      assignedAt: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
    },
    qc: {
      checkedBy: 'qc-inspector-raj',
      passed: true,
      visualInspection: true,
      nfcChipRead: true,
      qrScanTest: true,
    },
    shippingAddress: {
      line1: 'Plot 42, MIDC Industrial Area',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400093',
      recipientName: 'Vikram Joshi',
    },
    createdAt: new Date(Date.now() - 40 * 3600 * 1000).toISOString(),
  },
  {
    id: 'ord-103',
    orderNumber: 'OB-NFC-2627-00015',
    tenantName: 'Zeta Consulting LLP',
    items: [
      {
        cardId: 'card-301',
        seatId: 'seat-301',
        material: 'pvc',
        family: 'medium_employee',
        proofHash: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      },
    ],
    status: 'dispatched',
    tracking: {
      courier: 'Blue Dart',
      trackingNumber: 'BLUEDART-77889900',
      awbUrl: 'https://track.bluedart.com/77889900',
    },
    shippingAddress: {
      line1: '90 Residency Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560025',
      recipientName: 'Anita Rao',
    },
    createdAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
  },
];

function NfcFulfilmentBody() {
  const [orders, setOrders] = useState<NfcFulfilmentOrder[]>(INITIAL_NFC_ORDERS);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [_loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchOrders() {
      setLoading(true);
      const res = await opsApi.listNfcOrders(statusFilter);
      if (active && res && res.length > 0) {
        setOrders(res);
      }
      setLoading(false);
    }
    fetchOrders();
    return () => {
      active = false;
    };
  }, [statusFilter]);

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
    await opsApi.recordNfcQc(qcModalOrder.id, {
      checkedBy: 'ops-inspector',
      visualInspection,
      nfcChipRead,
      qrScanTest,
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === qcModalOrder.id
          ? {
              ...o,
              qc: {
                checkedBy: 'ops-inspector',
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
    await opsApi.dispatchNfcOrder(dispatchModalOrder.id, {
      courier,
      trackingNumber: trackingNumber.trim(),
      awbUrl: awbUrl.trim() || undefined,
      dispatchedBy: 'ops_admin',
    });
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">NFC Fulfilment Queue</h1>
          <p className="text-xs text-[#a39fa2] mt-1">
            Manage print vendors, export batch NDEF encoding payloads, execute QC checklists, and dispatch couriers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#171617] border border-[#333133] rounded-xl px-3 py-2 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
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
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 text-xs flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-emerald-400 font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#d6d2d5]">
            <thead className="bg-[#141314] text-[#a39fa2] uppercase text-[10px] tracking-wider border-b border-[#2d2b2d]">
              <tr>
                <th className="px-5 py-3.5">Order / Company</th>
                <th className="px-5 py-3.5">Units &amp; Material</th>
                <th className="px-5 py-3.5">Recipient &amp; Destination</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Vendor / Tracking</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242224]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#807b7f]">
                    No NFC orders in queue for this status.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#201e20] transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#f2efe9] font-mono">{order.orderNumber}</div>
                      <div className="text-[11px] text-[#a39fa2]">{order.tenantName}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div>
                        {order.items.length} card{order.items.length > 1 ? 's' : ''}
                      </div>
                      <div className="text-[11px] text-[#807b7f] uppercase">
                        {Array.from(new Set(order.items.map((i) => i.material))).join(', ')}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-[#f2efe9]">{order.shippingAddress.recipientName}</div>
                      <div className="text-[11px] text-[#807b7f]">
                        {order.shippingAddress.city}, {order.shippingAddress.state}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                          order.status === 'dispatched'
                            ? 'bg-blue-950/80 text-blue-300 border border-blue-800/60'
                            : order.status === 'qc'
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                            : order.status === 'printing'
                            ? 'bg-amber-950/80 text-amber-300 border border-amber-800/60'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[11px]">
                      {order.tracking ? (
                        <div>
                          <span className="font-semibold">{order.tracking.courier}: </span>
                          <span className="font-mono">{order.tracking.trackingNumber}</span>
                        </div>
                      ) : order.vendor ? (
                        <div className="text-[#a39fa2]">Assigned: {order.vendor.vendorName}</div>
                      ) : (
                        <span className="text-[#807b7f]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <button
                        onClick={() => setExportModalOrder(order)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#272527] hover:bg-[#333133] text-[#d6d2d5] text-xs border border-[#3e3c3e]"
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
                          className="px-2.5 py-1.5 rounded-lg bg-[#272527] hover:bg-[#333133] text-[#f37021] text-xs font-semibold border border-[#3e3c3e]"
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
                          className="px-3 py-1.5 rounded-lg bg-[#f37021] text-[#131213] text-xs font-bold shadow-sm"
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
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#1c1a1c] border border-[#333133] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h2 className="text-base font-bold text-[#f2efe9]">
              Quality Control Checklist — {qcModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-[#a39fa2]">
              Every physical card must pass all three inspections before courier dispatch is authorised.
            </p>

            <div className="space-y-3 bg-[#141314] p-4 rounded-xl border border-[#2b292b] text-xs">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visualInspection}
                  onChange={(e) => setVisualInspection(e.target.checked)}
                  className="rounded text-[#f37021] focus:ring-[#f37021]"
                />
                <span>1. Visual inspection: 300 DPI print clarity, bleed trim $90 \times 54$ mm, contrast pass</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nfcChipRead}
                  onChange={(e) => setNfcChipRead(e.target.checked)}
                  className="rounded text-[#f37021] focus:ring-[#f37021]"
                />
                <span>2. NFC Chip read &amp; NDEF URI verification (NTAG213/215 read test)</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qrScanTest}
                  onChange={(e) => setQrScanTest(e.target.checked)}
                  className="rounded text-[#f37021] focus:ring-[#f37021]"
                />
                <span>3. High-density 2D QR camera scanner test (&ge;20 mm size verified)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#2d2b2d]">
              <button
                onClick={() => setQcModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-[#272527] text-[#f2efe9] text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveQc}
                className="px-5 py-2.5 rounded-lg bg-[#f37021] text-[#131213] font-bold text-xs shadow-sm hover:brightness-105"
              >
                Record QC Results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#1c1a1c] border border-[#333133] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-base font-bold text-[#f2efe9]">
              Courier Dispatch — {dispatchModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-[#a39fa2]">
              Recipient: {dispatchModalOrder.shippingAddress.recipientName},{' '}
              {dispatchModalOrder.shippingAddress.city}
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[#a39fa2] block mb-1">Courier Partner</label>
                <select
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="w-full bg-[#141314] border border-[#333133] rounded-xl p-2.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                >
                  <option value="Blue Dart">Blue Dart</option>
                  <option value="Delhivery">Delhivery</option>
                  <option value="DTDC">DTDC</option>
                  <option value="India Post Speed Post">India Post Speed Post</option>
                </select>
              </div>

              <div>
                <label className="text-[#a39fa2] block mb-1">AWB / Tracking Number</label>
                <input
                  type="text"
                  placeholder="e.g. BLUEDART-12345678"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="w-full bg-[#141314] border border-[#333133] rounded-xl p-2.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                />
              </div>

              <div>
                <label className="text-[#a39fa2] block mb-1">Tracking URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://track.courier.com/..."
                  value={awbUrl}
                  onChange={(e) => setAwbUrl(e.target.value)}
                  className="w-full bg-[#141314] border border-[#333133] rounded-xl p-2.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#2d2b2d]">
              <button
                onClick={() => setDispatchModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-[#272527] text-[#f2efe9] text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleDispatch}
                disabled={!trackingNumber.trim()}
                className="px-5 py-2.5 rounded-lg bg-[#f37021] disabled:opacity-50 text-[#131213] font-bold text-xs shadow-sm hover:brightness-105"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NDEF Export Modal */}
      {exportModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#1c1a1c] border border-[#333133] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-3">
              <h2 className="text-sm font-bold text-[#f2efe9]">
                NDEF Chip Encoding Batch — {exportModalOrder.orderNumber}
              </h2>
              <button
                onClick={() => setExportModalOrder(null)}
                className="text-[#a39fa2] hover:text-[#f2efe9] text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="bg-[#141314] p-3 rounded-xl border border-[#2b292b] max-h-60 overflow-y-auto space-y-2 font-mono text-[11px]">
              {exportModalOrder.items.map((item, idx) => (
                <div key={idx} className="p-2 bg-[#1b191b] rounded border border-[#262426]">
                  <div className="text-[#f37021]">Card {idx + 1} ({item.material.toUpperCase()}):</div>
                  <div className="text-[#a39fa2]">NDEF URL: https://obg.in/r/{item.cardId}</div>
                  <div className="text-[#6b676a] text-[10px]">Proof SHA-256: {item.proofHash.slice(0, 16)}...</div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setExportModalOrder(null)}
                className="px-4 py-2 rounded-lg bg-[#272527] text-[#f2efe9] text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const DEFAULT_FULFILMENT_SESSION = {
  personId: 'ops-fulfil-1',
  name: 'Fulfilment Lead',
  email: 'fulfilment@onebridge.in',
  platformRoles: ['fulfilment' as const],
  mfaVerified: true,
};

export default function NfcFulfilmentPage() {
  return (
    <OpsGuard session={DEFAULT_FULFILMENT_SESSION} requiredRole="fulfilment">
      <NfcFulfilmentBody />
    </OpsGuard>
  );
}
