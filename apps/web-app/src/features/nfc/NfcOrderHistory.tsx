'use client';

import React from 'react';
import type { NfcOrder, NfcOrderStatus } from './types';

export interface NfcOrderHistoryProps {
  orders: NfcOrder[];
  onTrackOrder?: (order: NfcOrder) => void;
}

const ORDER_STEPS: { key: NfcOrderStatus; label: string }[] = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'proof_approved', label: 'Proof Approved' },
  { key: 'printing', label: 'Printing' },
  { key: 'encoding', label: 'NDEF Encoding' },
  { key: 'qc', label: 'QC Passed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'delivered', label: 'Delivered' },
];

export const NfcOrderHistory: React.FC<NfcOrderHistoryProps> = ({ orders }) => {
  if (orders.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl bg-[#1a181a] border border-[#2d2b2d] space-y-3">
        <span className="text-3xl">📦</span>
        <h3 className="text-base font-bold text-[#f2efe9]">No physical card orders yet</h3>
        <p className="text-xs text-[#a39fa2] max-w-sm mx-auto">
          Order premium PVC, Eco Bamboo, or Matte Metal cards with embedded NFC chips from the order wizard.
        </p>
      </div>
    );
  }

  const getStepIndex = (status: NfcOrderStatus) => {
    const idx = ORDER_STEPS.findIndex((s) => s.key === status);
    return idx === -1 ? 0 : idx;
  };

  return (
    <div className="space-y-6">
      {orders.map((order) => {
        const currentStepIdx = getStepIndex(order.status);

        return (
          <div
            key={order.id}
            className="rounded-2xl bg-[#1a181a] border border-[#2d2b2d] p-6 space-y-6 text-[#f2efe9] shadow-lg"
          >
            {/* Top Order Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2d2b2d] pb-4">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-extrabold text-[#f37021]">
                    {order.orderNumber}
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#201e20] text-[#a39fa2] border border-[#3e3c3e]">
                    {order.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#a39fa2] mt-1">
                  Ordered on {new Date(order.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })} • {order.items.length} card{order.items.length !== 1 ? 's' : ''}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-base font-bold font-mono text-[#f2efe9]">
                  ₹{(order.totalPaise / 100).toLocaleString('en-IN')}
                </span>
                {order.invoiceId && (
                  <a
                    href={`/invoices/${order.invoiceId}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628] transition-colors flex items-center gap-1.5"
                  >
                    <span>📄</span> Tax Invoice
                  </a>
                )}
              </div>
            </div>

            {/* Visual Step Timeline */}
            <div className="py-2" data-testid="order-timeline">
              <div className="flex items-center justify-between relative">
                {/* Connecting Line */}
                <div className="absolute top-3 left-4 right-4 h-0.5 bg-[#2d2b2d] -z-0" />
                <div
                  className="absolute top-3 left-4 h-0.5 bg-[#f37021] transition-all -z-0"
                  style={{
                    width: `${(currentStepIdx / (ORDER_STEPS.length - 1)) * 95}%`,
                  }}
                />

                {ORDER_STEPS.map((s, idx) => {
                  const isDone = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;

                  return (
                    <div
                      key={s.key}
                      className="flex flex-col items-center relative z-10 text-center"
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                          isCurrent
                            ? 'bg-[#f37021] text-[#131213] ring-4 ring-[#f37021]/20'
                            : isDone
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                            : 'bg-[#181618] text-[#736f72] border border-[#2d2b2d]'
                        }`}
                      >
                        {isDone && !isCurrent ? '✓' : idx + 1}
                      </div>
                      <span
                        className={`text-[10px] font-semibold mt-1.5 hidden sm:block ${
                          isCurrent
                            ? 'text-[#f37021]'
                            : isDone
                            ? 'text-[#f2efe9]'
                            : 'text-[#736f72]'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tracking & Courier Info (if dispatched/delivered) */}
            {order.tracking && (
              <div className="p-4 rounded-xl bg-[#201e20] border border-[#2d2b2d] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[#a39fa2] block text-[11px] uppercase tracking-wider font-semibold">
                    Courier Dispatch
                  </span>
                  <span className="font-semibold text-[#f2efe9]">
                    {order.tracking.courier} • AWB{' '}
                    <span className="font-mono text-[#f37021]">{order.tracking.trackingNumber}</span>
                  </span>
                </div>
                {order.tracking.awbUrl && (
                  <a
                    href={order.tracking.awbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-colors flex items-center gap-1.5"
                  >
                    Track Package ↗
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
