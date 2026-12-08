// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import NfcFulfilmentPage from '../app/nfc/page';
import { opsApi } from '../src/ops-api';
import { INITIAL_NFC_ORDERS } from './fixtures/ops-data';

vi.mock('../src/ops-auth', () => ({
  useOpsSession: () => ({ personId: 'ops-1', platformRoles: ['fulfilment'], mfaVerified: true }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('../src/ops-api', () => ({
  LOAD_FAILED: 'Could not load. Try again.',
  opsApi: { listNfcOrders: vi.fn(), recordNfcQc: vi.fn(), dispatchNfcOrder: vi.fn() },
}));

describe('F25 NFC Fulfilment Queue UI in Admin Console', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(opsApi.listNfcOrders).mockResolvedValue(INITIAL_NFC_ORDERS);
    vi.mocked(opsApi.recordNfcQc).mockResolvedValue(undefined);
    vi.mocked(opsApi.dispatchNfcOrder).mockResolvedValue(undefined);
  });
  it('renders NFC fulfilment queue with the orders the API returns', async () => {
    render(<NfcFulfilmentPage />);
    await screen.findByText('OB-NFC-2627-00018');

    expect(screen.getByText('NFC Fulfilment Queue')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00018')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00019')).toBeDefined();
    expect(screen.getByText('OB-NFC-2627-00015')).toBeDefined();
  });

  it('filters queue by status', async () => {
    render(<NfcFulfilmentPage />);
    await screen.findByText('OB-NFC-2627-00018');

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'dispatched' } });

    expect(screen.getByText('OB-NFC-2627-00015')).toBeDefined();
    expect(screen.queryByText('OB-NFC-2627-00018')).toBeNull();
  });

  it('opens and completes QC checklist', async () => {
    render(<NfcFulfilmentPage />);
    await screen.findByText('OB-NFC-2627-00018');

    const qcButton = screen.getByText('QC Checklist');
    fireEvent.click(qcButton);

    expect(screen.getByText(/Quality Control Checklist — OB-NFC-2627-00018/i)).toBeDefined();

    const recordBtn = screen.getByText('Record QC Results');
    fireEvent.click(recordBtn);

    expect(await screen.findByText(/QC passed for OB-NFC-2627-00018\. Ready for dispatch\./i)).toBeDefined();
  });

  it('opens dispatch modal and dispatches order', async () => {
    render(<NfcFulfilmentPage />);
    await screen.findByText('OB-NFC-2627-00018');

    const dispatchBtn = screen.getByText('Dispatch');
    fireEvent.click(dispatchBtn);

    expect(screen.getByText(/Courier Dispatch — OB-NFC-2627-00019/i)).toBeDefined();

    const trackingInput = screen.getByPlaceholderText('e.g. BLUEDART-12345678');
    fireEvent.change(trackingInput, { target: { value: 'BLUEDART-55443322' } });

    const confirmBtn = screen.getByText('Confirm Dispatch');
    fireEvent.click(confirmBtn);

    expect(await screen.findByText(/Dispatched order OB-NFC-2627-00019 via Blue Dart \(BLUEDART-55443322\)\./i)).toBeDefined();
  });

  it('previews NDEF encoding batch data', async () => {
    render(<NfcFulfilmentPage />);
    await screen.findByText('OB-NFC-2627-00018');

    const ndefButtons = screen.getAllByText('NDEF');
    fireEvent.click(ndefButtons[0]);

    expect(screen.getByText(/NDEF Chip Encoding Batch — OB-NFC-2627-00018/i)).toBeDefined();
    expect(screen.getByText(/NDEF URL: https:\/\/obg\.in\/r\/card-101/i)).toBeDefined();
  });
});
