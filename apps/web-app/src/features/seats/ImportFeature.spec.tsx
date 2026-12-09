// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { ImportModal } from './ImportModal';
import { apiClient } from '../../api-client';
import type { ImportPreviewResponse, ImportJobResponse } from '@onebridge/api-contracts';

describe('ImportModal and ImportPreview (F15)', () => {
  const tenantId = '01JACTENANTA00000000000000';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders upload dropzone and template links when modal is open', () => {
    render(<ImportModal tenantId={tenantId} isOpen={true} onClose={() => {}} />);

    expect(screen.getByTestId('import-modal-overlay')).toBeTruthy();
    expect(screen.getByText('Import a spreadsheet')).toBeTruthy();
    expect(screen.getByTestId('import-dropzone')).toBeTruthy();
    expect(screen.getByTestId('download-csv-template')).toBeTruthy();
    expect(screen.getByTestId('download-xlsx-template')).toBeTruthy();
    expect(screen.getByText(/Choose a CSV or Excel file/i)).toBeTruthy();
  });

  it('uploads file, parses preview, and displays row validation table', async () => {
    const mockPreview: ImportPreviewResponse = {
      jobId: 'import_job_123',
      totalRows: 2,
      validRows: 1,
      invalidRows: 1,
      warningRows: 0,
      columnsFound: ['name', 'designation', 'mobile'],
      missingColumns: [],
      planCapacity: {
        current: 3,
        allowed: 10,
        wouldExceed: false,
      },
      previewRows: [
        {
          rowNumber: 2,
          name: 'Aarav Sharma',
          designation: 'Engineering Lead',
          mobile: '+919876543210',
          status: 'valid',
          errors: [],
          warnings: [],
        },
        {
          rowNumber: 3,
          name: 'Pooja Verma',
          designation: '',
          mobile: '12345',
          status: 'invalid',
          errors: [
            { row: 3, column: 'designation', message: 'Designation is required' },
            { row: 3, column: 'mobile', message: 'Phone must be a valid 10-digit Indian number' },
          ],
          warnings: [],
        },
      ],
    };

    vi.spyOn(apiClient, 'importSeats').mockResolvedValue(mockPreview);

    const { container } = render(<ImportModal tenantId={tenantId} isOpen={true} onClose={() => {}} />);

    const file = new File(['content'], 'employees.csv', { type: 'text/csv' });
    const fileInput = container.querySelector('#employee-import-file-input') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
    });

    expect(apiClient.importSeats).toHaveBeenCalledWith(tenantId, file, 'employees.csv');

    // Wait for preview to render
    await waitFor(() => {
      expect(screen.getByTestId('import-preview-table-container')).toBeTruthy();
    });

    expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    expect(screen.getByText('Engineering Lead')).toBeTruthy();
    expect(screen.getByText('Pooja Verma')).toBeTruthy();
    expect(screen.getByText(/Designation is required/i)).toBeTruthy();
    expect(screen.getByTestId('import-row-2')).toBeTruthy();
    expect(screen.getByTestId('import-row-3')).toBeTruthy();
  });

  it('displays plan capacity warning if valid rows exceed available capacity', async () => {
    const mockPreviewOverCapacity: ImportPreviewResponse = {
      jobId: 'import_job_over_cap',
      totalRows: 5,
      validRows: 5,
      invalidRows: 0,
      warningRows: 0,
      columnsFound: ['name', 'designation', 'mobile'],
      missingColumns: [],
      planCapacity: {
        current: 8,
        allowed: 10,
        wouldExceed: true,
      },
      previewRows: [
        {
          rowNumber: 2,
          name: 'Emp 1',
          designation: 'Engineer 1',
          mobile: '+919876543210',
          status: 'valid',
          errors: [],
          warnings: [],
        },
      ],
    };

    vi.spyOn(apiClient, 'importSeats').mockResolvedValue(mockPreviewOverCapacity);

    const { container } = render(<ImportModal tenantId={tenantId} isOpen={true} onClose={() => {}} />);

    const file = new File(['content'], 'bulk.csv', { type: 'text/csv' });
    const fileInput = container.querySelector('#employee-import-file-input') as HTMLInputElement;

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('plan-capacity-alert')).toBeTruthy();
    });

    expect(screen.getByText(/more cards than your plan allows/i)).toBeTruthy();
  });

  it('confirms import and renders completion summary', async () => {
    const mockPreview: ImportPreviewResponse = {
      jobId: 'import_job_confirm',
      totalRows: 2,
      validRows: 2,
      invalidRows: 0,
      warningRows: 0,
      columnsFound: ['name', 'designation', 'mobile'],
      missingColumns: [],
      planCapacity: {
        current: 2,
        allowed: 10,
        wouldExceed: false,
      },
      previewRows: [
        {
          rowNumber: 2,
          name: 'Ramesh Sen',
          designation: 'Staff Engineer',
          mobile: '+919876543210',
          status: 'valid',
          errors: [],
          warnings: [],
        },
      ],
    };

    const mockJobResult: ImportJobResponse = {
      id: 'import_job_confirm',
      tenantId,
      status: 'completed',
      totalRows: 2,
      processedRows: 2,
      successfulRows: 2,
      failedRows: 0,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    vi.spyOn(apiClient, 'importSeats').mockResolvedValue(mockPreview);
    vi.spyOn(apiClient, 'confirmImport').mockResolvedValue(mockJobResult);
    const onSuccess = vi.fn();

    const { container } = render(
      <ImportModal tenantId={tenantId} isOpen={true} onClose={() => {}} onSuccess={onSuccess} />
    );

    const file = new File(['content'], 'valid.csv', { type: 'text/csv' });
    const fileInput = container.querySelector('#employee-import-file-input') as HTMLInputElement;

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('confirm-import-button')).toBeTruthy();
    });

    const confirmButton = screen.getByTestId('confirm-import-button');
    await act(async () => {
      fireEvent.click(confirmButton);
    });

    expect(apiClient.confirmImport).toHaveBeenCalledWith('import_job_confirm', {
      sendInvites: true,
    });

    await waitFor(() => {
      expect(screen.getByTestId('import-result-summary')).toBeTruthy();
    });

    expect(screen.getByText(/Import completed/i)).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByTestId('download-import-result-report')).toBeTruthy();
    expect(onSuccess).toHaveBeenCalled();
  });
});
