'use client';

import React, { useEffect, useState } from 'react';
import { Skeleton } from '@onebridge/ui-kit';
import { apiClient } from '../../../src/api-client';
import { NfcFeature } from '../../../src/features/nfc';
import type { CardOption } from '../../../src/features/nfc/NfcOrderWizard';
import type { NfcOrder } from '../../../src/features/nfc/types';
import { useAdmin } from '../../../src/shell/AdminFrame';

export default function NfcDashboardPage() {
  const { tenantId } = useAdmin();
  const [cards, setCards] = useState<CardOption[] | null>(null);
  const [orders, setOrders] = useState<NfcOrder[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [cardSummaries, nfcOrders] = await Promise.all([
        apiClient.listCardSummaries(tenantId).catch(() => []),
        apiClient.listNfcOrders(tenantId).catch(() => []),
      ]);
      if (cancelled) return;
      setCards(
        cardSummaries.map((c) => ({
          id: c.id,
          seatId: c.seatId || c.id,
          name: c.name || 'Cardholder',
          roleTitle: (c as { title?: string; role?: string }).title || (c as { role?: string }).role || undefined,
        }))
      );
      setOrders((nfcOrders as unknown as NfcOrder[]) || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (!cards) return <Skeleton height={240} />;
  return <NfcFeature tenantId={tenantId} cards={cards} initialOrders={orders} />;
}
