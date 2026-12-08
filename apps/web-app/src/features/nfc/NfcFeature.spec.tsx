// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { apiClient } from '../../api-client';
import type { NfcOrder } from './types';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NfcFeature } from './NfcFeature';
import { NfcOrderWizard } from './NfcOrderWizard';
import { NfcCardManager } from './NfcCardManager';

describe('F19, F20, F21 Physical NFC & Printed Cards Web-App Feature', () => {
  const mockCards = [
    { id: 'card-1', seatId: 'seat-1', name: 'Vikram Mehta', roleTitle: 'VP Technology' },
    { id: 'card-2', seatId: 'seat-2', name: 'Ananya Roy', roleTitle: 'Operations Lead' },
  ];

  const orderFixture: NfcOrder = {
    id: 'ord-test-1',
    orderNumber: 'OB-NFC-2026-0042',
    tenantId: 'tenant-test',
    items: [
      { cardId: 'card-1', seatId: 'seat-1', cardName: 'Vikram Mehta', material: 'metal', designFamily: 'owner_leadership', unitPricePaise: 249900 },
    ],
    status: 'dispatched',
    subtotalPaise: 249900,
    discountPaise: 0,
    discountPercentage: 0,
    taxPaise: 44982,
    totalPaise: 294882,
    shippingAddress: { recipientName: 'Vikram Mehta', phone: '+91 90000 00000', line1: 'Test line', city: 'Mumbai', state: 'Maharashtra', postalCode: '400051' },
    createdAt: '2026-10-01T00:00:00.000Z',
  };

  it('invents no cards, orders or chips when the server cannot be reached', async () => {
    vi.spyOn(apiClient, 'listCardSummaries').mockRejectedValue(new Error('down'));
    vi.spyOn(apiClient, 'listNfcOrders').mockRejectedValue(new Error('down'));
    render(<NfcFeature tenantId="tenant-test" />);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not load'));
    expect(screen.queryByText(/OB-NFC-|Rajesh|Priya/)).toBeNull();
  });

  it('renders NFC feature tabs and switches to Order Tracking & History', () => {
    render(<NfcFeature tenantId="tenant-test" cards={mockCards} initialOrders={[orderFixture]} />);

    expect(screen.getByText('Physical NFC & Printed Cards')).toBeDefined();
    expect(screen.getByText('Order Physical NFC Cards')).toBeDefined();

    // Click Order Tracking & History tab
    const historyTab = screen.getByText('Order Tracking & History');
    fireEvent.click(historyTab);

    expect(screen.getByText('OB-NFC-2026-0042')).toBeDefined();
    expect(screen.getByTestId('order-timeline')).toBeDefined();
  });

  it('displays metal QR-only advisory banner when metal material is selected', () => {
    render(<NfcOrderWizard tenantId="tenant-test" cards={mockCards} />);

    // Select Metal
    const metalButton = screen.getByText('Matte Titanium & Steel Executive Card');
    fireEvent.click(metalButton);

    expect(screen.getByTestId('metal-qr-advisory')).toBeDefined();
    expect(
      screen.getByText(/Metal Cards Feature High-Density QR Codes Only/i)
    ).toBeDefined();
  });

  it('calculates live pricing and applies 10% volume discount for 50+ cards', () => {
    // Generate 55 mock cards
    const bulkCards = Array.from({ length: 55 }, (_, i) => ({
      id: `card-${i + 1}`,
      seatId: `seat-${i + 1}`,
      name: `Employee ${i + 1}`,
    }));

    render(<NfcOrderWizard tenantId="tenant-test" cards={bulkCards} />);

    // Proceed to Step 2
    fireEvent.click(screen.getByText('Continue to Cardholders →'));

    // Select All (55 cards)
    const selectAllBtn = screen.getByText('Select All');
    fireEvent.click(selectAllBtn);

    // Verify 10% volume discount badge and text
    const summaryPanel = screen.getByTestId('pricing-summary-panel');
    expect(summaryPanel).toBeDefined();
    expect(screen.getByText(/Volume Discount \(10% off\)/i)).toBeDefined();
  });

  it('strictly enforces proof approval before payment button is enabled (D-PROOF-ORDER)', async () => {
    render(<NfcOrderWizard tenantId="tenant-test" cards={mockCards} />);

    // Step 1 -> Step 2
    fireEvent.click(screen.getByText('Continue to Cardholders →'));

    // Step 2 -> Step 3
    fireEvent.click(screen.getByText('Continue to Shipping →'));

    // Fill shipping form
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Ramesh Kumar/i), {
      target: { value: 'Sandeep Bodapudi' },
    });
    fireEvent.change(screen.getByPlaceholderText(/\+91 98765 43210/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Plot 104, OneBridge Plaza/i), {
      target: { value: 'Plot 104, BKC' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Mumbai/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByPlaceholderText(/400001/i), {
      target: { value: '400051' },
    });

    // Step 3 -> Step 4
    fireEvent.click(screen.getByText('Review Proofs & Checkout →'));

    // On Step 4, payment button MUST be disabled initially
    const payBtn = screen.getByTestId('pay-now-button');
    expect(payBtn.hasAttribute('disabled')).toBe(true);

    // Open Proof Inspection Modal
    const inspectBtn = screen.getByTestId('open-proof-modal-button');
    fireEvent.click(inspectBtn);

    expect(screen.getByText('Physical Print Proof Inspection')).toBeDefined();
    expect(screen.getByTestId('proof-preview-stage')).toBeDefined();

    // Verify approve button inside modal is disabled until checkbox is checked
    const modalApproveBtn = screen.getByTestId('approve-proof-button');
    expect(modalApproveBtn.hasAttribute('disabled')).toBe(true);

    // Check mandatory approval checkbox
    const checkbox = screen.getByTestId('proof-approval-checkbox');
    fireEvent.click(checkbox);
    expect(modalApproveBtn.hasAttribute('disabled')).toBe(false);

    // Click approve in modal
    fireEvent.click(modalApproveBtn);

    // After modal closes with approval, main Pay button must now be enabled!
    expect(screen.getByText('✓ Proof Approved')).toBeDefined();
    expect(payBtn.hasAttribute('disabled')).toBe(false);
  });

  it('renders card security management and deactivates lost chip with privacy notice', () => {
    let disabledUid = '';
    let disableReason = '';

    const testChips = [
      {
        uid: '04:AA:BB:CC:DD:EE:FF',
        tenantId: 'tenant-test',
        cardId: 'card-1',
        seatId: 'seat-1',
        cardName: 'Vikram Mehta',
        material: 'pvc' as const,
        status: 'active' as const,
        shortLinkCode: 'vmehta',
      },
    ];

    render(
      <NfcCardManager
        chips={testChips}
        onDisableChip={(uid, reason) => {
          disabledUid = uid;
          disableReason = reason;
        }}
      />
    );

    expect(screen.getByText('Vikram Mehta')).toBeDefined();
    expect(screen.getByText('Active')).toBeDefined();

    // Click Report Lost / Stolen
    const reportBtn = screen.getByText('Report Lost / Stolen');
    fireEvent.click(reportBtn);

    // Verify privacy warning dialog
    expect(screen.getByText('Report Card Lost or Stolen?')).toBeDefined();
    expect(screen.getByText(/Zero Personal Data Privacy Invariant/i)).toBeDefined();

    // Confirm deactivation
    const confirmBtn = screen.getByText('Confirm & Disable Chip');
    fireEvent.click(confirmBtn);

    expect(disabledUid).toBe('04:AA:BB:CC:DD:EE:FF');
    expect(disableReason).toBe('lost');
  });
});
