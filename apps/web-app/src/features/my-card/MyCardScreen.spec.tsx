// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MyCardScreen } from './MyCardScreen';

describe('MyCardScreen Component (F24 PWA)', () => {
  const defaultProps = {
    cardId: 'card-pwa-test-1',
    name: 'Vikram Merchant',
    designation: 'Managing Partner',
    companyName: 'Merchant & Co',
    businessId: 'IN-MH-2026-001',
    phone: '+91 98200 11223',
    email: 'vikram@merchant.in',
    shortUrl: 'https://cards.onebridge.in/c/vikram-m',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders hero card with cardholder details and business ID', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Vikram Merchant')).toBeTruthy();
    expect(screen.getByText('Managing Partner')).toBeTruthy();
    expect(screen.getByText('Merchant & Co')).toBeTruthy();
    expect(screen.getByText('ID: IN-MH-2026-001')).toBeTruthy();
  });

  it('renders quick action buttons: WhatsApp, NFC Tap, and vCard', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('WhatsApp')).toBeTruthy();
    expect(screen.getByText('NFC Tap')).toBeTruthy();
    expect(screen.getByText('Save vCard')).toBeTruthy();
    expect(screen.getByText('Download QR')).toBeTruthy();
    expect(screen.getByText('Copy Link')).toBeTruthy();
  });

  it('opens and closes offline lead capture modal', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    const openModalBtn = screen.getByText('Capture Lead (Offline Ready)');
    await act(async () => {
      fireEvent.click(openModalBtn);
    });

    expect(screen.getByText('Capture Visitor Lead')).toBeTruthy();
    expect(screen.getByLabelText('Visitor Name *')).toBeTruthy();
    expect(screen.getByLabelText('Phone Number *')).toBeTruthy();

    const cancelBtn = screen.getByText('Cancel');
    await act(async () => {
      fireEvent.click(cancelBtn);
    });

    expect(screen.queryByText('Capture Visitor Lead')).toBeNull();
  });

  it('validates required DPDP consent before saving lead', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    const openModalBtn = screen.getByText('Capture Lead (Offline Ready)');
    await act(async () => {
      fireEvent.click(openModalBtn);
    });

    fireEvent.change(screen.getByLabelText('Visitor Name *'), {
      target: { value: 'Anita Roy' },
    });
    fireEvent.change(screen.getByLabelText('Phone Number *'), {
      target: { value: '+91 99000 88776' },
    });

    const form = screen.getByRole('dialog').querySelector('form')!;
    await act(async () => {
      fireEvent.submit(form);
    });

    // Consent was unchecked, so error is displayed
    expect(
      screen.getByText('Visitor consent is required under DPDP regulations.')
    ).toBeTruthy();
  });
});
