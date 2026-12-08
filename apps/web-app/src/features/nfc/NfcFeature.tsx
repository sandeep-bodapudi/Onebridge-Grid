'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '../../api-client';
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

export const NfcFeature: React.FC<NfcFeatureProps> = ({
  tenantId,
  cards: givenCards,
  initialOrders,
  initialChips = [],
}) => {
  const [activeTab, setActiveTab] = useState<'order' | 'history' | 'security'>('order');
  const [isCatalogueOpen, setIsCatalogueOpen] = useState(false);
  const [cards, setCards] = useState<CardOption[] | null>(givenCards ?? null);
  const [orders, setOrders] = useState<NfcOrder[]>(initialOrders ?? []);
  const [chips, setChips] = useState<PhysicalCardChip[]>(initialChips);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const failed = () => active && setError('Could not load. Try again.');
    if (!givenCards) {
      apiClient
        .listCardSummaries(tenantId)
        .then((list) => {
          if (!active) return;
          setCards(list.map((x) => ({ id: x.id, seatId: x.seatId ?? x.id, name: x.name || x.designation || 'Unnamed card', roleTitle: x.designation })));
        })
        .catch(failed);
    }
    if (!initialOrders) {
      apiClient
        .listNfcOrders(tenantId)
        .then((list) => active && setOrders(list as unknown as NfcOrder[]))
        .catch(failed);
    }
    return () => {
      active = false;
    };
    // The props are only starting values.
  }, [tenantId]);

  const handleOrderCreated = (newOrder: NfcOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    setActiveTab('history');
  };

  const handleDisableChip = async (uid: string, reason: string) => {
    try {
      await apiClient.disableNfcChip(tenantId, uid, reason);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not disable the card. Try again.');
      return;
    }
    setChips((prev) =>
      prev.map((c) =>
        c.uid === uid ? { ...c, status: 'disabled', disabledAt: new Date().toISOString(), disabledReason: reason } : c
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

      {error && (
        <p role="alert" className="rounded-xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-200">
          {error}
        </p>
      )}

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
      {activeTab === 'order' && cards && (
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
