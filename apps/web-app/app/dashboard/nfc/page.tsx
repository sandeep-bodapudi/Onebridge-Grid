'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../../src/api-client';
import { NfcFeature } from '../../../src/features/nfc';
import type { CardOption } from '../../../src/features/nfc/NfcOrderWizard';
import type { NfcOrder } from '../../../src/features/nfc/types';

export default function NfcDashboardPage() {
  const router = useRouter();
  const [tenantId, setTenantId] = useState<string>('');
  const [cards, setCards] = useState<CardOption[]>([]);
  const [orders, setOrders] = useState<NfcOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        if (!apiClient.getAccessToken()) {
          await apiClient.silentRefresh();
        }
        const me = (await apiClient.getMe()) as { activeTenant?: { tenantId?: string; id?: string } };
        const activeTenantId = me.activeTenant?.tenantId || me.activeTenant?.id || '';
        setTenantId(activeTenantId);

        if (activeTenantId) {
          const [cardSummaries, nfcOrders] = await Promise.all([
            apiClient.listCardSummaries(activeTenantId).catch(() => []),
            apiClient.listNfcOrders(activeTenantId).catch(() => []),
          ]);
          const mappedCards: CardOption[] = cardSummaries.map((c) => ({
            id: c.id,
            seatId: c.seatId || c.id,
            name: c.name || 'Cardholder',
            roleTitle: (c as { title?: string; role?: string }).title || (c as { role?: string }).role || undefined,
          }));
          setCards(mappedCards);
          setOrders((nfcOrders as unknown as NfcOrder[]) || []);
        }
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="text-sm font-mono text-[#a39fa2]">Loading NFC Card Studio...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131213] text-[#f2efe9] p-6 md:p-8">
      <NfcFeature tenantId={tenantId} cards={cards} initialOrders={orders} />
    </div>
  );
}
