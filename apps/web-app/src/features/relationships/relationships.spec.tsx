// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConfirmedPartnersTable } from './ConfirmedPartnersTable';
import { ProposalsInbox } from './ProposalsInbox';
import { apiClient } from '../../api-client';
import type { Relationship } from '@onebridge/api-contracts';

describe('N06 Verified Business Relationships UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ConfirmedPartnersTable', () => {
    it('renders confirmed partners and correctly badges KYB verified, confirmed, and same-owner entities', () => {
      const mockPartners: Relationship[] = [
        {
          id: 'rel-1',
          fromTenantId: 'org-main',
          toTenantId: 'org-kyb-verified',
          fromCompanyName: 'My Company',
          toCompanyName: 'Tata Steel Distribution',
          type: 'supplier_of',
          reverseType: 'client_of',
          status: 'confirmed',
          visibility: 'public',
          isVerified: true,
          isRelatedCompany: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'rel-2',
          fromTenantId: 'org-main',
          toTenantId: 'org-unverified-partner',
          fromCompanyName: 'My Company',
          toCompanyName: 'Local Transport Co',
          type: 'contractor_for',
          reverseType: 'client_of',
          status: 'confirmed',
          visibility: 'private',
          isVerified: false,
          isRelatedCompany: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'rel-3',
          fromTenantId: 'org-main',
          toTenantId: 'org-sister-company',
          fromCompanyName: 'My Company',
          toCompanyName: 'Bharat Alloys LLP',
          type: 'partner',
          reverseType: 'partner',
          status: 'confirmed',
          visibility: 'public',
          isVerified: true,
          isRelatedCompany: true,
          createdAt: new Date().toISOString(),
        },
      ];

      render(
        <ConfirmedPartnersTable
          orgId="org-main"
          partners={mockPartners}
          onPartnersUpdated={vi.fn()}
        />
      );

      // Verify partner names
      expect(screen.getByText('Tata Steel Distribution')).toBeDefined();
      expect(screen.getByText('Local Transport Co')).toBeDefined();
      expect(screen.getByText('Bharat Alloys LLP')).toBeDefined();

      // Verify badging rules
      expect(screen.getByText('Verified relationship')).toBeDefined();
      expect(screen.getByText('Confirmed relationship')).toBeDefined();
      expect(screen.getByText('Related company')).toBeDefined();
    });

    it('toggles privacy visibility when visibility button is clicked', async () => {
      vi.spyOn(apiClient, 'updateRelationship').mockResolvedValue({} as unknown as Relationship);
      const onUpdated = vi.fn();

      const mockPartner: Relationship = {
        id: 'rel-1',
        fromTenantId: 'org-main',
        toTenantId: 'org-tata',
        fromCompanyName: 'My Company',
        toCompanyName: 'Tata Steel Distribution',
        type: 'supplier_of',
        reverseType: 'client_of',
        status: 'confirmed',
        visibility: 'public',
        isVerified: true,
        isRelatedCompany: false,
        createdAt: new Date().toISOString(),
      };

      render(
        <ConfirmedPartnersTable
          orgId="org-main"
          partners={[mockPartner]}
          onPartnersUpdated={onUpdated}
        />
      );

      const privacyBtn = screen.getByRole('button', { name: /Public/i });
      fireEvent.click(privacyBtn);

      await waitFor(() => {
        expect(apiClient.updateRelationship).toHaveBeenCalledWith('org-main', 'rel-1', {
          visibility: 'private',
        });
      });
    });
  });

  describe('ProposalsInbox', () => {
    it('renders inbound relationship proposals and calls confirmRelationship on action', async () => {
      vi.spyOn(apiClient, 'confirmRelationship').mockResolvedValue({} as unknown as Relationship);
      const onProcessed = vi.fn();

      const mockProposals: Relationship[] = [
        {
          id: 'rel-prop-1',
          fromTenantId: 'org-acme',
          toTenantId: 'org-main',
          fromCompanyName: 'Acme Precision Tools',
          toCompanyName: 'My Company',
          type: 'supplier_of',
          reverseType: 'client_of',
          status: 'proposed',
          visibility: 'public',
          isVerified: false,
          isRelatedCompany: false,
          createdAt: new Date().toISOString(),
        },
      ];

      render(
        <ProposalsInbox
          orgId="org-main"
          proposals={mockProposals}
          onProposalProcessed={onProcessed}
        />
      );

      expect(screen.getByText('Acme Precision Tools')).toBeDefined();
      const confirmBtn = screen.getByRole('button', { name: /Confirm/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(apiClient.confirmRelationship).toHaveBeenCalledWith('org-main', 'rel-prop-1');
        expect(onProcessed).toHaveBeenCalled();
      });
    });
  });
});
