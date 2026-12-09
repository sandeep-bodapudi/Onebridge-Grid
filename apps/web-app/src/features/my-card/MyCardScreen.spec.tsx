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
    expect(screen.getByText(/IN-MH-2026-001/)).toBeTruthy();
  });

  it('renders the share actions in plain words', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Share on WhatsApp')).toBeTruthy();
    expect(screen.getByText('Copy link')).toBeTruthy();
    expect(screen.getByText('Download QR')).toBeTruthy();
    expect(screen.getByText('Save contact')).toBeTruthy();
    expect(screen.getByText('Show this to a customer. It works without internet.')).toBeTruthy();
    expect(screen.queryByText(/NFC/)).toBeNull();
    for (const t of ['My card', 'My leads', 'Messages', 'Profile']) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });

  it('opens and closes offline lead capture modal', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    const openModalBtn = screen.getByText('Add a lead');
    await act(async () => {
      fireEvent.click(openModalBtn);
    });

    expect(screen.getByRole('heading', { name: 'Add a lead' })).toBeTruthy();
    expect(screen.getByLabelText('Visitor name')).toBeTruthy();
    expect(screen.getByLabelText('Phone number')).toBeTruthy();

    const cancelBtn = screen.getByText('Cancel');
    await act(async () => {
      fireEvent.click(cancelBtn);
    });

    expect(screen.queryByRole('heading', { name: 'Add a lead' })).toBeNull();
  });

  it('validates required DPDP consent before saving lead', async () => {
    render(<MyCardScreen {...defaultProps} />);

    await act(async () => {
      await Promise.resolve();
    });

    const openModalBtn = screen.getByText('Add a lead');
    await act(async () => {
      fireEvent.click(openModalBtn);
    });

    fireEvent.change(screen.getByLabelText('Visitor name'), {
      target: { value: 'Anita Roy' },
    });
    fireEvent.change(screen.getByLabelText('Phone number'), {
      target: { value: '+91 99000 88776' },
    });

    const form = screen.getByRole('dialog').querySelector('form')!;
    await act(async () => {
      fireEvent.submit(form);
    });

    // Consent was unchecked, so error is displayed
    expect(
      screen.getByText('Ask the visitor to agree before you save their details.')
    ).toBeTruthy();
  });
});
