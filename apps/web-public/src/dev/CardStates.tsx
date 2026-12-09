'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { VisitorCard, type VisitorCardProps } from '@onebridge/ui-kit';

const READY: NonNullable<VisitorCardProps['data']> = {
  cardId: 'OB-ABC123-E0001',
  slug: 'acme-steels/sneha-reddy',
  status: 'published',
  templateId: 'classic-charcoal',
  language: 'en',
  verifiedBadge: true,
  person: {
    name: 'Meera Iyer',
    designation: 'Head of sales, Pune head office',
    phone: '+919876543210',
    email: 'meera@sahyadri.example',
    bio: 'Supplier of TMT bars and structural steel to builders and dealers across Pune.',
  },
  company: { id: 'org_1', businessId: 'OB-ABC123', name: 'Sahyadri Steel Works', brandColours: { band: '#1F3A5F', accent: '#F68713', text: '#FFFFFF' } },
  branch: { id: 'b1', name: 'Pune head office', address: 'Bhosari MIDC, Pune', mapPin: { lat: 18.63, lng: 73.85 } },
  sections: [{ type: 'about', order: 0, content: { text: 'Certified steel, delivered on time.' } }],
  actions: {
    saveContactUrl: '/c/acme-steels/sneha-reddy/vcard',
    whatsappUrl: 'https://wa.me/919876543210',
    callUrl: 'tel:+919876543210',
    emailUrl: 'mailto:meera@sahyadri.example',
    directionsUrl: 'https://www.google.com/maps/search/?api=1&query=18.63,73.85',
  },
};

const STATES: NonNullable<VisitorCardProps['state']>[] = ['ready', 'loading', 'unactivated', 'inactive', 'offboarded', 'deactivated', 'plan_lapsed', 'not_found'];

/** /dev/card-states?state=inactive&lang=hi shows one state of the visitor card. */
export function CardStates() {
  const params = useSearchParams();
  const raw = params.get('state') as VisitorCardProps['state'];
  const state = raw && STATES.includes(raw) ? raw : 'ready';
  const lang = params.get('lang') === 'hi' ? 'hi' : 'en';
  return <VisitorCard state={state} data={state === 'ready' ? { ...READY, language: lang } : undefined} companyName="Sahyadri Steel Works" />;
}
