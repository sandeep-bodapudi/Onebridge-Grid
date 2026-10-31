'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../src/api-client';
import { MyCardScreen } from '../../src/features/my-card';
import type { Card, CardSummary, Organization } from '@onebridge/api-contracts';

export default function MyCardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cardData, setCardData] = useState<{
    cardId: string;
    name: string;
    designation?: string;
    companyName: string;
    businessId?: string;
    phone?: string;
    email?: string;
    shortUrl: string;
    brandColor?: string;
  } | null>(null);

  useEffect(() => {
    // Register scoped service worker for My Card PWA
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/my-card-sw.js', { scope: '/my-card/' })
        .catch(() => undefined);
    }

    async function loadCard() {
      try {
        if (!apiClient.getAccessToken()) {
          await apiClient.silentRefresh();
        }
        const me = (await apiClient.getMe()) as {
          person?: { id?: string; name?: string; phone?: string; email?: string };
          activeTenant?: { tenantId?: string; id?: string; businessId?: string };
        };

        const tenantId = me.activeTenant?.tenantId || me.activeTenant?.id || '';
        if (!tenantId) {
          router.push('/login');
          return;
        }

        const [org, seats, cardSummaries] = await Promise.all([
          apiClient.getOrganization(tenantId).catch(() => null),
          apiClient.listSeats(tenantId, { limit: 100 }).catch(() => null),
          apiClient.listCardSummaries(tenantId).catch(() => [] as CardSummary[]),
        ]);

        const ownSeat = seats?.items?.find((s) => s.personId && s.personId === me.person?.id);
        const ownCard = cardSummaries.find(
          (c) => (c.seatId || c.id) === (ownSeat?.id || me.person?.id)
        ) || cardSummaries[0];

        const cardId = ownCard?.id || ownSeat?.id || 'card-pwa-default';
        const cardName = ownCard?.name || me.person?.name || 'Professional Cardholder';
        const companyName = org?.name || 'OneBridge Network';
        const businessId = org?.businessId || me.activeTenant?.businessId;
        const shortUrl = ownCard?.publicUrl || apiClient.publicCardUrl(ownCard?.slug || cardId);

        setCardData({
          cardId,
          name: cardName,
          designation: ownSeat?.title || undefined,
          companyName,
          businessId,
          phone: me.person?.phone,
          email: me.person?.email,
          shortUrl,
          brandColor: '#1B2A4A',
        });
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    }

    loadCard();
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-charcoal text-warm-paper flex items-center justify-center p-4">
        <div className="text-sm font-mono text-warm-paper/60 animate-pulse">
          Loading your card...
        </div>
      </main>
    );
  }

  if (!cardData) return null;

  return (
    <main className="min-h-screen bg-charcoal-deep">
      <MyCardScreen
        cardId={cardData.cardId}
        name={cardData.name}
        designation={cardData.designation}
        companyName={cardData.companyName}
        businessId={cardData.businessId}
        phone={cardData.phone}
        email={cardData.email}
        shortUrl={cardData.shortUrl}
        brandColor={cardData.brandColor}
        onSignOut={async () => {
          await apiClient.logout();
          router.push('/login');
        }}
      />
    </main>
  );
}
