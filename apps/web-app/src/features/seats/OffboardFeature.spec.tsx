// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { OffboardDrawer } from './OffboardDrawer';
import { HandoverSummaryModal } from './HandoverSummaryModal';
import { BulkActionsBar } from './BulkActionsBar';
import { apiClient } from '../../api-client';
import type { HandoverSummaryResponse } from '@onebridge/api-contracts';

describe('Offboarding & Handover UI (F16) and Bulk Actions (F15)', () => {
  const tenantId = '01JACTENANTA00000000000000';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('OffboardDrawer', () => {
    const seat = {
      id: 'OB-7KQ2MX-E0002',
      title: 'Senior Account Executive',
      personId: 'person_rohit',
      personName: 'Rohit Deshmukh',
    };

    const availableSeats = [
      { id: 'OB-7KQ2MX-E0001', title: 'VP of Sales' },
      { id: 'OB-7KQ2MX-E0002', title: 'Senior Account Executive' },
      { id: 'OB-7KQ2MX-E0003', title: 'Account Manager' },
    ];

    it('renders policy warning notice and visitor disposition options', () => {
      render(
        <OffboardDrawer
          tenantId={tenantId}
          seat={seat}
          availableSeats={availableSeats}
          isOpen={true}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      expect(screen.getByTestId('offboard-drawer')).toBeTruthy();
      expect(screen.getByText('Did Rohit Deshmukh leave the company?')).toBeTruthy();
      expect(screen.getByText('What happens')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Record that Rohit left' })).toBeTruthy();
      expect(screen.getByText(/leads and the numbers stay with the company/i)).toBeTruthy();
      expect(screen.getByTestId('option-deactivated-message')).toBeTruthy();
      expect(screen.getByTestId('option-redirect-successor')).toBeTruthy();
      expect(screen.getByTestId('option-redirect-company')).toBeTruthy();
    });

    it('submits offboard with departure message and calls apiClient.offboardSeat', async () => {
      const mockSummary: HandoverSummaryResponse = {
        seatId: seat.id,
        tenantId,
        offboardedPersonName: 'Rohit Deshmukh',
        offboardedAt: new Date().toISOString(),
        visitorAction: 'deactivated_message',
        leadsRetainedCount: 14,
        analyticsSummary: {
          totalCardViews: 320,
          totalSaves: 45,
          totalShares: 12,
        },
        activeSessionsRevoked: 2,
        generatedInMs: 42,
      };

      vi.spyOn(apiClient, 'offboardSeat').mockResolvedValue(mockSummary);
      const onSuccess = vi.fn();
      const onClose = vi.fn();

      render(
        <OffboardDrawer
          tenantId={tenantId}
          seat={seat}
          availableSeats={availableSeats}
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('option-deactivated-message'));
      });
      const submitButton = screen.getByTestId('confirm-offboard-button');
      await act(async () => {
        fireEvent.click(submitButton);
      });

      expect(apiClient.offboardSeat).toHaveBeenCalledWith(tenantId, seat.id, {
        visitorAction: 'deactivated_message',
        customMessage: 'This person is no longer with the company.',
      });
      expect(onSuccess).toHaveBeenCalledWith(mockSummary);
      expect(onClose).toHaveBeenCalled();
    });

    it('submits offboard with successor redirect and lead transfer', async () => {
      const mockSummary: HandoverSummaryResponse = {
        seatId: seat.id,
        tenantId,
        offboardedPersonName: 'Rohit Deshmukh',
        offboardedAt: new Date().toISOString(),
        visitorAction: 'redirect_successor',
        redirectDestination: 'https://cards.example/c/acme/ob-7kq2mx-e0001',
        leadsRetainedCount: 20,
        leadsTransferredToSeatId: 'OB-7KQ2MX-E0001',
        analyticsSummary: {
          totalCardViews: 150,
          totalSaves: 20,
          totalShares: 5,
        },
        activeSessionsRevoked: 1,
        generatedInMs: 38,
      };

      vi.spyOn(apiClient, 'offboardSeat').mockResolvedValue(mockSummary);
      const onSuccess = vi.fn();

      render(
        <OffboardDrawer
          tenantId={tenantId}
          seat={seat}
          availableSeats={availableSeats}
          isOpen={true}
          onClose={() => {}}
          onSuccess={onSuccess}
        />
      );

      // Select redirect successor
      const successorRadio = screen.getByTestId('option-redirect-successor');
      await act(async () => {
        fireEvent.click(successorRadio);
      });

      const successorSelect = screen.getByTestId('successor-seat-select');
      await act(async () => {
        fireEvent.change(successorSelect, { target: { value: 'OB-7KQ2MX-E0001' } });
      });

      const submitButton = screen.getByTestId('confirm-offboard-button');
      await act(async () => {
        fireEvent.click(submitButton);
      });

      expect(apiClient.offboardSeat).toHaveBeenCalledWith(tenantId, seat.id, {
        visitorAction: 'redirect_successor',
        successorSeatId: 'OB-7KQ2MX-E0001',
        transferLeadsToSeatId: 'OB-7KQ2MX-E0001',
      });
      expect(onSuccess).toHaveBeenCalledWith(mockSummary);
    });
  });

  describe('HandoverSummaryModal', () => {
    it('renders KPI counts, session revocation SLA, and lead retention note', () => {
      const summary: HandoverSummaryResponse = {
        seatId: 'OB-7KQ2MX-E0002',
        tenantId,
        offboardedPersonName: 'Priya Patel',
        offboardedAt: new Date().toISOString(),
        visitorAction: 'redirect_company',
        redirectDestination: 'https://cards.example/co/acme',
        leadsRetainedCount: 35,
        analyticsSummary: {
          totalCardViews: 850,
          totalSaves: 110,
          totalShares: 42,
        },
        activeSessionsRevoked: 3,
        generatedInMs: 55,
      };

      const onClose = vi.fn();
      render(<HandoverSummaryModal summary={summary} isOpen={true} onClose={onClose} />);

      expect(screen.getByTestId('handover-summary-modal')).toBeTruthy();
      expect(screen.getByText(/Priya Patel has left. Nothing was lost./i)).toBeTruthy();
      expect(screen.getByText(/signed out of 3 devices/i)).toBeTruthy();
      expect(screen.getByTestId('leads-retained-count').textContent).toBe('35');
      expect(screen.getByText('850')).toBeTruthy();
      expect(screen.getByText('110')).toBeTruthy();
      expect(screen.getByText('42')).toBeTruthy();
      expect(screen.getByText(/Recorded at/i)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('BulkActionsBar', () => {
    it('renders when seats are selected and triggers bulk action callback', async () => {
      const onExecuteAction = vi.fn().mockResolvedValue(undefined);
      const onClearSelection = vi.fn();

      render(
        <BulkActionsBar
          selectedSeatIds={['OB-1', 'OB-2', 'OB-3']}
          branches={[{ id: 'b1', name: 'Mumbai HQ' }]}
          departments={[{ id: 'd1', name: 'Engineering' }]}
          onClearSelection={onClearSelection}
          onExecuteAction={onExecuteAction}
        />
      );

      expect(screen.getByTestId('bulk-actions-bar')).toBeTruthy();
      expect(screen.getByText('3')).toBeTruthy();
      expect(screen.getByText('selected')).toBeTruthy();

      // Click resend invites
      const resendBtn = screen.getByRole('button', { name: /Resend invites/i });
      await act(async () => {
        fireEvent.click(resendBtn);
      });

      expect(onExecuteAction).toHaveBeenCalledWith('resend_invites', undefined);
      expect(onClearSelection).toHaveBeenCalled();
    });
  });
});
