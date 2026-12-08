import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const revalidate = 300;

interface PageProps {
  params: Promise<{ city: string; industry: string }>;
  searchParams: Promise<{ cursor?: string }>;
}

function getRequirementsApiUrl(): string {
  return process.env.REQUIREMENTS_API_URL || process.env.NEXT_PUBLIC_REQUIREMENTS_API_URL || 'http://localhost:4015';
}

function getSiteUrl(): string {
  return (process.env.WEB_PUBLIC_URL || 'http://localhost:3003').replace(/\/+$/, '');
}

function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3002').replace(/\/+$/, '');
}

interface BoardResponse {
  items: Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    deliveryCity: string;
    neededByDate?: string;
    budgetRange?: {
      min?: number;
      max?: number;
      currency: string;
      hideFromSuppliers?: boolean;
    };
    buyerDisplayName?: string;
    createdAt: string;
  }>;
  nextCursor?: string;
}

async function fetchPublicBoard(city: string, industry: string, cursor?: string): Promise<BoardResponse> {
  const q = new URLSearchParams();
  if (cursor) q.set('cursor', cursor);
  const qs = q.toString();
  try {
    const res = await fetch(
      `${getRequirementsApiUrl()}/board/${encodeURIComponent(city)}/${encodeURIComponent(industry)}${qs ? `?${qs}` : ''}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return { items: [] };
    return res.json();
  } catch {
    return { items: [] };
  }
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const city = decodeURIComponent(params.city);
  const industry = decodeURIComponent(params.industry);
  const data = await fetchPublicBoard(params.city, params.industry);
  const count = data.items.length;
  const title = `Buyer Requirements & RFQs for ${industry} in ${city} | OneBridge Grid`;
  const description = `Discover ${count} live verified buyer RFQs and business requirements for ${industry} in ${city}. Submit quotes through OneBridge Grid.`;
  const canonicalUrl = `${getSiteUrl()}/board/${params.city}/${params.industry}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: count > 0,
      follow: true,
    },
    openGraph: {
      title,
      description,
      type: 'website',
      url: canonicalUrl,
    },
  };
}

export default async function PublicBoardPage({ params: paramsPromise, searchParams: searchParamsPromise }: PageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const city = decodeURIComponent(params.city);
  const industry = decodeURIComponent(params.industry);
  const data = await fetchPublicBoard(params.city, params.industry, searchParams?.cursor);
  const items = data.items;

  return (
    <div className="min-h-screen bg-[#131213] text-[#f2efe9] px-4 py-8 md:py-12">
      <div className="max-w-4xl mx-auto">
        {/* Header Breadcrumbs */}
        <div className="text-xs text-gray-500 mb-4 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-300">Home</Link>
          <span>/</span>
          <span className="capitalize">{city}</span>
          <span>/</span>
          <span className="text-[#F37021] font-semibold capitalize">{industry} RFQs</span>
        </div>

        <div className="border-b border-[#2D2D2D] pb-6 mb-8">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-2">
            Buyer Requirements for <span className="text-[#F37021] capitalize">{industry}</span> in{' '}
            <span className="capitalize">{city}</span>
          </h1>
          <p className="text-sm text-gray-400">
            Live commercial requirements posted by verified buyers across India looking for reliable suppliers and vendors.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-12 text-center text-gray-400">
            <h2 className="text-lg font-bold text-gray-200 mb-2">No active requirements in this sector yet</h2>
            <p className="text-xs text-gray-400 max-w-md mx-auto mb-6">
              Be the first to post an RFQ or register your company profile on OneBridge Grid to get matched when new requirements are posted.
            </p>
            <a
              href={`${getAppUrl()}/login`}
              className="inline-flex items-center px-6 py-3 rounded-xl bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 transition-all min-h-[44px]"
            >
              Post a Requirement
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((rfq) => (
              <div
                key={rfq.id}
                className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-6 hover:border-[#3D3D3D] transition-colors shadow-sm"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#262626] text-gray-300 uppercase mb-2">
                      {rfq.category}
                    </span>
                    <h2 className="text-base font-bold text-white mb-1.5">{rfq.title}</h2>
                    <p className="text-xs text-gray-400">
                      Posted by <span className="text-gray-200 font-semibold">{rfq.buyerDisplayName || `A verified buyer in ${city}`}</span> • Delivery in{' '}
                      <span className="text-gray-200 font-semibold">{rfq.deliveryCity}</span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    {rfq.budgetRange && !rfq.budgetRange.hideFromSuppliers ? (
                      <div className="mb-2">
                        <span className="text-[10px] text-gray-500 uppercase block font-semibold">Budget Range</span>
                        <span className="text-base font-bold text-emerald-400">
                          ₹{rfq.budgetRange.min?.toLocaleString('en-IN') || '0'} – ₹
                          {rfq.budgetRange.max?.toLocaleString('en-IN') || 'Open'}
                        </span>
                      </div>
                    ) : (
                      <div className="mb-2">
                        <span className="text-[10px] text-gray-500 uppercase block font-semibold">Budget</span>
                        <span className="text-xs font-semibold text-gray-400 italic">Competitive Bidding</span>
                      </div>
                    )}
                    <a
                      href={`${getAppUrl()}/login`}
                      className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 transition-all min-h-[44px]"
                    >
                      Submit Quote
                    </a>
                  </div>
                </div>

                <p className="text-xs text-gray-300 line-clamp-3 leading-relaxed mb-4">
                  {rfq.description}
                </p>

                {rfq.neededByDate && (
                  <div className="text-[11px] text-gray-500 pt-3 border-t border-[#262626]">
                    Needed by: {new Date(rfq.neededByDate).toLocaleDateString()}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

