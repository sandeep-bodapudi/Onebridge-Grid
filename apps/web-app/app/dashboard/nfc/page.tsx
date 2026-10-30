'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../../src/api-client';
import { NfcFeature } from '../../../src/features/nfc';
import type { CardOption } from '../../../src/features/nfc/NfcOrderWizard';

export default function NfcDashboardPage() {
  const router = useRouter();
  const [tenantId, setTenantId] = useState<string>('');
  const [cards, setCards] = useState<CardOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        if (!apiClient.getAccessToken()) {
          await apiClient.silentRefresh();
        }
        const me: any = await apiClient.getMe();
        const activeTenantId = me.activeTenant?.tenantId || me.activeTenant?.id || '';
        setTenantId(activeTenantId);

        if (activeTenantId) {
          const cardSummaries = await apiClient.listCardSummaries(activeTenantId).catch(() => []);
          const mappedCards: CardOption[] = cardSummaries.map((c: any) => ({
            id: c.id,
            seatId: c.seatId || c.id,
            name: c.name || 'Cardholder',
            roleTitle: c.title || c.role || undefined,
          }));
          setCards(mappedCards);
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
      <NfcFeature tenantId={tenantId} cards={cards} />
    </div>
  );
}
