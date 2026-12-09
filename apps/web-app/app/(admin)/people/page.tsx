'use client';

import React, { useState } from 'react';
import { PageHeader, Tabs } from '@onebridge/ui-kit';
import { CardsFeature } from '../../../src/features/cards';
import { QrFeature } from '../../../src/features/qr-codes';
import { SeatsFeature } from '../../../src/features/seats';
import { useAdmin } from '../../../src/shell/AdminFrame';

type Tab = 'people' | 'cards';

export default function PeoplePage() {
  const { tenantId, role, isAdmin, plan, companyName, businessId, brandKit, org, profile } = useAdmin();
  const [tab, setTab] = useState<Tab>(isAdmin ? 'people' : 'cards');
  const [seatId, setSeatId] = useState<string | null>(null);
  const colours = brandKit?.brandColours;
  const paidPlan = plan === 'free' ? 'starter' : plan;

  return (
    <div className="space-y-6">
      <PageHeader title="People and cards" subtitle="Everyone who meets customers, and the card each of them shares." />
      {isAdmin ? (
        <Tabs
          tabs={[
            { id: 'people', label: 'People' },
            { id: 'cards', label: 'Cards' },
          ]}
          activeTab={tab}
          onChange={(id) => setTab(id as Tab)}
        />
      ) : null}
      {tab === 'people' && isAdmin ? (
        <SeatsFeature
          tenantId={tenantId}
          plan={paidPlan}
          onEditCard={(id) => {
            setSeatId(id);
            setTab('cards');
          }}
        />
      ) : (
        <CardsFeature
          tenantId={tenantId}
          userRole={role}
          personId={profile.person?.id}
          initialSeatId={seatId}
          company={{
            name: companyName,
            businessId,
            brandColours: colours ? { band: colours.band, accent: colours.accent, text: colours.text } : undefined,
            logoUrl: brandKit?.logo || org?.logo || undefined,
          }}
          renderCardExtras={(card) =>
            card.status === 'published' ? (
              <QrFeature tenantId={tenantId} cardId={card.id} cardName={card.name} userRole={(role as 'owner' | 'admin' | 'employee') || 'employee'} />
            ) : (
              <p className="text-sm text-muted">Publish this card to get its QR code and short link.</p>
            )
          }
        />
      )}
    </div>
  );
}
