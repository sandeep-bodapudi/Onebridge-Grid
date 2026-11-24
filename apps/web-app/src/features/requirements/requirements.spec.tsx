// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CompareQuotesModal } from './CompareQuotesModal';
import { PostRequirementModal } from './PostRequirementModal';
import { apiClient } from '../../api-client';
import type { Requirement, BuyerQuoteComparisonView } from '@onebridge/api-contracts';

describe('N07 Buyer Requirements & RFQ UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('PostRequirementModal', () => {
    it('prevents submission and displays warning when contact info is entered in specifications', () => {
      render(
        <PostRequirementModal
          isOpen={true}
          onClose={vi.fn()}
          onRequirementCreated={vi.fn()}
        />
      );

      const titleInput = screen.getByLabelText('Requirement Title');
      const descInput = screen.getByLabelText('Detailed Specifications');
      const submitBtn = screen.getByRole('button', { name: /Publish Requirement/i });

      fireEvent.change(titleInput, { target: { value: 'Need 500 MT Steel' } });
      fireEvent.change(descInput, { target: { value: 'Call me on 9849012345 for details' } });

      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText(/Direct contact info detected/i)).toBeDefined();
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
    });

    it('allows valid requirement submission with hidden budget toggle', async () => {
      vi.spyOn(apiClient, 'createRequirement').mockResolvedValue({ id: 'req-1' } as unknown as Requirement);
      const onCreated = vi.fn();
      const onClose = vi.fn();

      render(
        <PostRequirementModal
          isOpen={true}
          onClose={onClose}
          onRequirementCreated={onCreated}
        />
      );

      fireEvent.change(screen.getByLabelText('Requirement Title'), { target: { value: 'Need 100 Industrial Valves' } });
      fireEvent.change(screen.getByLabelText('Delivery City'), { target: { value: 'Pune, Maharashtra' } });
      fireEvent.change(screen.getByLabelText('Detailed Specifications'), {
        target: { value: 'Stainless steel 316 ball valves 2 inch diameter for chemical plant.' },
      });
      fireEvent.click(screen.getByLabelText('Hide budget from suppliers'));

      const submitBtn = screen.getByRole('button', { name: /Publish Requirement/i });
      expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(apiClient.createRequirement).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Need 100 Industrial Valves',
            deliveryCity: 'Pune, Maharashtra',
          }),
          undefined
        );
      });
    });
  });

  describe('CompareQuotesModal', () => {
    it('renders side-by-side quotes with verified supplier badges and confirmed relationship counts', async () => {
      vi.spyOn(apiClient, 'getRequirementResponses').mockResolvedValue({
        requirement: {} as unknown as Requirement,
        quotes: [
          {
            id: 'resp-1',
            requirementId: 'req-101',
            supplierTenantId: 'org-apex',
            supplierCompanyName: 'Apex Steel & Alloys',
            isSupplierVerified: true,
            confirmedRelationshipsCount: 14,
            conversationId: 'conv-1',
            pricePaise: 250000000,
            leadTimeDays: 7,
            availability: 'In Stock',
            note: 'Grade 550D with test certificate from accredited lab.',
            status: 'submitted',
            submittedAt: new Date().toISOString(),
          },
          {
            id: 'resp-2',
            requirementId: 'req-101',
            supplierTenantId: 'org-prime',
            supplierCompanyName: 'Prime Metals Corp',
            isSupplierVerified: false,
            confirmedRelationshipsCount: 2,
            conversationId: 'conv-2',
            pricePaise: 245000000,
            leadTimeDays: 10,
            availability: 'In Stock',
            note: 'Immediate dispatch from our Bhiwandi stockyard.',
            status: 'submitted',
            submittedAt: new Date().toISOString(),
          },
        ],
      } as unknown as BuyerQuoteComparisonView);

      render(
        <CompareQuotesModal
          isOpen={true}
          requirementId="req-101"
          requirementTitle="500 MT TMT Rebar"
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('Apex Steel & Alloys')).toBeDefined();
        expect(screen.getByText('Prime Metals Corp')).toBeDefined();
      });

      expect(screen.getByText('Verified')).toBeDefined();
      expect(screen.getByText(/14 confirmed network relationships/i)).toBeDefined();
      expect(screen.getByText(/2 confirmed network relationships/i)).toBeDefined();
      expect(screen.getByText('₹25,00,000')).toBeDefined();
      expect(screen.getByText('₹24,50,000')).toBeDefined();
    });

    it('shortlists a quote when shortlist button is clicked', async () => {
      vi.spyOn(apiClient, 'getRequirementResponses').mockResolvedValue({
        requirement: {} as unknown as Requirement,
        quotes: [
          {
            id: 'resp-1',
            requirementId: 'req-101',
            supplierTenantId: 'org-apex',
            supplierCompanyName: 'Apex Steel & Alloys',
            isSupplierVerified: true,
            confirmedRelationshipsCount: 14,
            conversationId: 'conv-1',
            pricePaise: 250000000,
            leadTimeDays: 7,
            availability: 'In Stock',
            note: 'Grade 550D with test cert.',
            status: 'submitted',
            submittedAt: new Date().toISOString(),
          },
        ],
      } as unknown as BuyerQuoteComparisonView);

      vi.spyOn(apiClient, 'shortlistQuote').mockResolvedValue(undefined);

      render(
        <CompareQuotesModal
          isOpen={true}
          requirementId="req-101"
          requirementTitle="500 MT TMT Rebar"
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('Apex Steel & Alloys')).toBeDefined();
      });

      const shortlistBtn = screen.getByRole('button', { name: 'Shortlist' });
      fireEvent.click(shortlistBtn);

      await waitFor(() => {
        expect(apiClient.shortlistQuote).toHaveBeenCalledWith('req-101', 'resp-1', undefined);
      });
    });
  });
});
