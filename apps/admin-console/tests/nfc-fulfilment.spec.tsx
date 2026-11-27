// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import NfcFulfilmentPage from '../app/nfc/page';

vi.mock('../src/ops-api', () => ({
  opsApi: {
    listNfcOrders: vi.fn().mockResolvedValue([]),
    assignNfcVendor: vi.fn().mockResolvedValue(true),
    recordNfcQc: vi.fn().mockResolvedValue(true),
    dispatchNfcOrder: vi.fn().mockResolvedValue(true),
    markNfcDelivered: vi.fn().mockResolvedValue(true),
  },
}));

describe('F25 NFC Fulfilment Queue UI in Admin Console', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('renders NFC fulfilment queue with initial seed orders', () => {
    render(<NfcFulfilmentPage />);

    expect(screen.getByText('NFC Fulfilment Queue')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00018')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00019')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00015')).toBeDefined();
  });

  it('filters queue by status', () => {
    render(<NfcFulfilmentPage />);

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'dispatched' } });

    expect(screen.getByText('OB-NFC-2627-00015')).toBeDefined();
    expect(screen.queryByText('OB-NFC-2627-00018')).toBeNull();
  });

  it('opens and completes QC checklist', async () => {
    render(<NfcFulfilmentPage />);

    const qcButton = screen.getByText('QC Checklist');
    fireEvent.click(qcButton);

    expect(screen.getByText(/Quality Control Checklist — OB-NFC-2627-00018/i)).toBeDefined();

    const recordBtn = screen.getByText('Record QC Results');
    fireEvent.click(recordBtn);

    expect(await screen.findByText(/QC passed for OB-NFC-2627-00018\. Ready for dispatch\./i)).toBeDefined();
  });

  it('opens dispatch modal and dispatches order', async () => {
    render(<NfcFulfilmentPage />);

    const dispatchBtn = screen.getByText('Dispatch');
    fireEvent.click(dispatchBtn);

    expect(screen.getByText(/Courier Dispatch — OB-NFC-2627-00019/i)).toBeDefined();

    const trackingInput = screen.getByPlaceholderText('e.g. BLUEDART-12345678');
    fireEvent.change(trackingInput, { target: { value: 'BLUEDART-55443322' } });

    const confirmBtn = screen.getByText('Confirm Dispatch');
    fireEvent.click(confirmBtn);

    expect(await screen.findByText(/Dispatched order OB-NFC-2627-00019 via Blue Dart \(BLUEDART-55443322\)\./i)).toBeDefined();
  });

  it('previews NDEF encoding batch data', () => {
    render(<NfcFulfilmentPage />);

    const ndefButtons = screen.getAllByText('NDEF');
    fireEvent.click(ndefButtons[0]);

    expect(screen.getByText(/NDEF Chip Encoding Batch — OB-NFC-2627-00018/i)).toBeDefined();
    expect(screen.getByText(/NDEF URL: https:\/\/obg\.in\/r\/card-101/i)).toBeDefined();
  });
});
