'use client';

import React, { useState } from 'react';
import type { NfcOrder, PhysicalCardChip } from './types';
import { NfcCatalogueModal } from './NfcCatalogueModal';
import { NfcOrderWizard, CardOption } from './NfcOrderWizard';
import { NfcOrderHistory } from './NfcOrderHistory';
import { NfcCardManager } from './NfcCardManager';

export interface NfcFeatureProps {
  tenantId: string;
  cards?: CardOption[];
  initialOrders?: NfcOrder[];
  initialChips?: PhysicalCardChip[];
}

const DEFAULT_MOCK_CARDS: CardOption[] = [
  { id: 'card-1', seatId: 'seat-1', name: 'Rajesh Sharma', roleTitle: 'Managing Director' },
  { id: 'card-2', seatId: 'seat-2', name: 'Priya Patel', roleTitle: 'Head of Sales' },
  { id: 'card-3', seatId: 'seat-3', name: 'Amit Verma', roleTitle: 'Senior Architect' },
];

const DEFAULT_MOCK_ORDERS: NfcOrder[] = [
  {
    id: 'ord-m5-001',
    orderNumber: 'OB-NFC-2026-0042',
    tenantId: 'tenant-1',
    items: [
      {
        cardId: 'card-1',
        seatId: 'seat-1',
        cardName: 'Rajesh Sharma',
        material: 'metal',
        designFamily: 'owner_leadership',
        unitPricePaise: 249900,
        proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
    ],
    status: 'dispatched',
    subtotalPaise: 249900,
    discountPaise: 0,
    discountPercentage: 0,
    taxPaise: 44982,
    totalPaise: 294882,
    shippingAddress: {
      recipientName: 'Rajesh Sharma',
      phone: '+91 98200 12345',
      line1: 'OneBridge Towers, 14th Floor, BKC',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400051',
    },
    tracking: {
      courier: 'BlueDart Express',
      trackingNumber: 'BD74829103IN',
      awbUrl: 'https://track.bluedart.com/BD74829103IN',
    },
    invoiceId: 'inv-nfc-001',
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
];

const DEFAULT_MOCK_CHIPS: PhysicalCardChip[] = [
  {
    uid: '04:A2:3B:4C:5D:6E:7F',
    tenantId: 'tenant-1',
    cardId: 'card-1',
    seatId: 'seat-1',
    cardName: 'Rajesh Sharma',
    material: 'metal',
    status: 'active',
    shortLinkCode: 'rsharma',
    activatedAt: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString(),
  },
  {
    uid: '04:11:22:33:44:55:66',
    tenantId: 'tenant-1',
    cardId: 'card-2',
    seatId: 'seat-2',
    cardName: 'Priya Patel',
    material: 'pvc',
    status: 'active',
    shortLinkCode: 'ppatel',
    activatedAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
  },
];

export const NfcFeature: React.FC<NfcFeatureProps> = ({
  tenantId,
  cards = DEFAULT_MOCK_CARDS,
  initialOrders = DEFAULT_MOCK_ORDERS,
  initialChips = DEFAULT_MOCK_CHIPS,
}) => {
  const [activeTab, setActiveTab] = useState<'order' | 'history' | 'security'>('order');
  const [isCatalogueOpen, setIsCatalogueOpen] = useState(false);
  const [orders, setOrders] = useState<NfcOrder[]>(initialOrders);
  const [chips, setChips] = useState<PhysicalCardChip[]>(initialChips);

  const handleOrderCreated = (newOrder: NfcOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    setActiveTab('history');
  };

  const handleDisableChip = async (uid: string, reason: string) => {
    setChips((prev) =>
      prev.map((c) =>
        c.uid === uid
          ? {
              ...c,
              status: 'disabled',
              disabledAt: new Date().toISOString(),
              disabledReason: reason,
            }
          : c
      )
    );
  };

  return (
    <div className="space-y-8 font-sans max-w-6xl mx-auto">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-2xl">💳</span>
            <h1 className="text-2xl font-bold tracking-tight text-[#f2efe9]">
              Physical NFC & Printed Cards
            </h1>
          </div>
          <p className="text-sm text-[#a39fa2] mt-1">
            Order enterprise PVC, eco bamboo, and titanium metal cards with contactless NFC chips and branded QR codes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsCatalogueOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#201e20] transition-colors flex items-center gap-2"
          >
            <span>📖</span> Pricing & Materials
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('order')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-colors shadow-md flex items-center gap-2"
          >
            <span className="text-base leading-none">+</span> Order Cards
          </button>
        </div>
      </div>

      {/* Tabs Row */}
      <div className="flex items-center gap-2 border-b border-[#2d2b2d] pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('order')}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'order'
              ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
              : 'text-[#a39fa2] hover:text-[#f2efe9]'
          }`}
        >
          New Card Order
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'history'
              ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
              : 'text-[#a39fa2] hover:text-[#f2efe9]'
          }`}
        >
          <span>Order Tracking & History</span>
          {orders.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#181618] text-[#f37021]">
              {orders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'security'
              ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
              : 'text-[#a39fa2] hover:text-[#f2efe9]'
          }`}
        >
          <span>Hardware Chips & Security</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#181618] text-emerald-400">
            {chips.filter((c) => c.status === 'active').length}
          </span>
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'order' && (
        <NfcOrderWizard
          tenantId={tenantId}
          cards={cards}
          onOrderCreated={handleOrderCreated}
        />
      )}

      {activeTab === 'history' && <NfcOrderHistory orders={orders} />}

      {activeTab === 'security' && (
        <NfcCardManager
          chips={chips}
          onDisableChip={handleDisableChip}
          onOrderReplacement={() => setActiveTab('order')}
        />
      )}

      {/* Pricing Catalogue Modal */}
      <NfcCatalogueModal
        isOpen={isCatalogueOpen}
        onClose={() => setIsCatalogueOpen(false)}
        onSelectMaterial={() => {
          setActiveTab('order');
        }}
      />
    </div>
  );
};
