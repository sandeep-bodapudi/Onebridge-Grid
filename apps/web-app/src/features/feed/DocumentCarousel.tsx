'use client';

import React, { useState } from 'react';

export interface DocumentCarouselProps {
  documentUrl: string;
  title?: string;
  pageCount?: number;
}

export const DocumentCarousel: React.FC<DocumentCarouselProps> = ({
  documentUrl,
  title = 'Corporate Presentation & Product Spec',
  pageCount = 4,
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  const prevPage = () => {
    setCurrentPage((p) => Math.max(1, p - 1));
  };

  const nextPage = () => {
    setCurrentPage((p) => Math.min(pageCount, p + 1));
  };

  const slides = [
    {
      page: 1,
      badge: 'Executive Brief',
      headline: 'Company Capabilities & Production Capacity',
      description: 'Overview of verified facilities, production output per quarter, and QA certifications.',
    },
    {
      page: 2,
      badge: 'Product Specifications',
      headline: 'Technical Tolerances & Chemical Compositions',
      description: 'Detailed compliance breakdown adhering to IS & ASTM standards with lab test reports.',
    },
    {
      page: 3,
      badge: 'Commercial Terms',
      headline: 'Minimum Order Quantities & Credit Lines',
      description: 'Volume discount tiers, LC & Net-30 payment support for verified corporate buyers.',
    },
    {
      page: 4,
      badge: 'Verification & Compliance',
      headline: 'OneBridge Verified Digital Audit Seal',
      description: 'All documents and test certificates are cryptographically anchored to company identity.',
    },
  ];

  const activeSlide = slides[(currentPage - 1) % slides.length];

  return (
    <div
      role="region"
      aria-label="Document slide deck preview"
      className="bg-[#141414] border border-[#2D2D2D] rounded-xl overflow-hidden my-3 text-white shadow-sm"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#1B1B1B] border-b border-[#2A2A2A]">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="text-base">📄</span>
          <span className="text-xs font-semibold text-gray-200 truncate">{title}</span>
        </div>
        <a
          href={documentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#252525] hover:bg-[#F37021] text-gray-200 hover:text-[#1B2A4A] text-xs font-semibold transition-colors min-h-[36px]"
        >
          <span>Open Document</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      {/* Slide Display Area */}
      <div className="relative p-6 bg-gradient-to-br from-[#1C1C1C] via-[#161616] to-[#111111] min-h-[170px] flex flex-col justify-center border-b border-[#2A2A2A]">
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#F37021]/15 text-[#F37021] border border-[#A04E08]/40">
            {activeSlide.badge}
          </span>
          <span className="text-[11px] font-mono text-gray-400">
            Page {currentPage} of {pageCount}
          </span>
        </div>

        <h5 className="text-sm font-bold text-gray-100 mb-1 leading-snug">
          {activeSlide.headline}
        </h5>
        <p className="text-xs text-gray-400 leading-relaxed">
          {activeSlide.description}
        </p>

        {/* Subtle page indicator lines */}
        <div className="flex gap-1.5 mt-4">
          {Array.from({ length: pageCount }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                i + 1 === currentPage ? 'bg-[#F37021]' : 'bg-[#2E2E2E]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#181818]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevPage}
            disabled={currentPage === 1}
            aria-label="Previous page"
            className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#242424] text-gray-300 hover:bg-[#2F2F2F] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm font-bold"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={nextPage}
            disabled={currentPage === pageCount}
            aria-label="Next page"
            className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#242424] text-gray-300 hover:bg-[#2F2F2F] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm font-bold"
          >
            ›
          </button>
        </div>

        <span className="text-xs text-gray-400 font-medium">
          Slide {currentPage} / {pageCount}
        </span>
      </div>
    </div>
  );
};
