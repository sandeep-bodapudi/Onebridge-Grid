// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { CallRequest } from '@onebridge/api-contracts';
import { CallRequestModal } from './CallRequestModal';
import { CallsApp } from './CallsApp';
import { apiClient } from '../../api-client';

const mockCallRequest: CallRequest = {
  id: 'call-1',
  status: 'requested',
  requester: {
    type: 'member',
    id: 'p1',
    name: 'Requester Person',
    handle: 'requester',
    verified: false,
  },
  receiver: {
    type: 'company',
    id: 'org-1',
    name: 'Acme Corp',
    handle: 'acme',
    verified: true,
  },
  topic: 'sales_enquiry',
  slots: [
    {
      start: '2026-10-30T10:00:00.000Z',
      end: '2026-10-30T10:30:00.000Z',
    },
  ],
  language: 'en',
  createdAt: '2026-10-29T10:00:00.000Z',
  expiresAt: '2026-10-31T10:00:00.000Z',
  note: 'Interested in annual enterprise plan',
};

describe('N11 CallRequestModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates mandatory consent before calling apiClient.createCallRequest', async () => {
    const createSpy = vi.spyOn(apiClient, 'createCallRequest').mockResolvedValue(mockCallRequest);
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    render(
      <CallRequestModal
        target={{ type: 'company', id: 'org-1', name: 'Acme Corp' }}
        isOpen={true}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    expect(screen.getByText('Request a Call')).toBeDefined();
    expect(screen.getByText(/Schedule a direct callback with Acme Corp/)).toBeDefined();

    const phoneInput = screen.getByLabelText(/Your Phone Number/);
    fireEvent.change(phoneInput, { target: { value: '9876543210' } });

    const submitBtn = screen.getByText('Request Callback');
    // Disabled without consent
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

    // Check consent
    const consentBox = screen.getByLabelText(/I consent to sharing my phone number/);
    fireEvent.click(consentBox);

    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: { type: 'company', id: 'org-1' },
          topic: 'sales_enquiry',
          phone: '+919876543210',
          consent: true,
        })
      );
      expect(onSuccess).toHaveBeenCalledWith(mockCallRequest);
      expect(onClose).toHaveBeenCalled();
    });
  });
});

describe('N11 CallsApp', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders call requests and allows receiver to accept a slot', async () => {
    vi.spyOn(apiClient, 'getMyCallRequests').mockResolvedValue({
      items: [mockCallRequest],
      nextCursor: undefined,
    });

    const scheduledCall: CallRequest = {
      ...mockCallRequest,
      status: 'scheduled',
      scheduledAt: mockCallRequest.slots[0].start,
      requesterPhone: '+919876543210',
    };

    const acceptSpy = vi.spyOn(apiClient, 'acceptCallRequest').mockResolvedValue(scheduledCall);

    render(<CallsApp isOrgMember={false} />);

    await waitFor(() => {
      expect(screen.getByText('sales_enquiry')).toBeDefined();
      expect(screen.getAllByText('requested').length).toBeGreaterThan(0);
      expect(screen.getByText(/Interested in annual enterprise plan/)).toBeDefined();
    });

    const chooseSlotBtn = screen.getByText('Choose this slot');
    fireEvent.click(chooseSlotBtn);

    await waitFor(() => {
      expect(acceptSpy).toHaveBeenCalledWith('call-1', {
        start: mockCallRequest.slots[0].start!,
        end: mockCallRequest.slots[0].end!,
      });
      expect(screen.getAllByText('scheduled').length).toBeGreaterThan(0);
      expect(screen.getByText('+919876543210')).toBeDefined();
    });
  });
});
