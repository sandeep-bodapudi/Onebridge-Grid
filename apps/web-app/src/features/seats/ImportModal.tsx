'use client';

import React, { useState } from 'react';
import type { ImportPreviewResponse, ImportJobResponse } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { ImportPreviewTable } from './ImportPreviewTable';
import { UploadCloud, FileSpreadsheet, X, Check, Loader2, Download } from 'lucide-react';

export interface ImportModalProps {
  tenantId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  tenantId,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [_file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [sendInvites, setSendInvites] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);
  const [jobResult, setJobResult] = useState<ImportJobResponse | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setError(null);
    setIsLoading(true);

    try {
      const previewRes = await apiClient.importSeats(tenantId, selectedFile, selectedFile.name);
      setPreview(previewRes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to parse import file');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setIsConfirming(true);
    setError(null);

    try {
      const result = await apiClient.confirmImport(preview.jobId, { sendInvites });
      setJobResult(result);
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'We could not finish the import. Try again.');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPreview(null);
    setJobResult(null);
    setError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      data-testid="import-modal-overlay"
    >
      <div className="relative w-full max-w-4xl rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-ink">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="import-modal-title" className="text-lg font-bold text-ink">
                Import a spreadsheet
              </h2>
              <p className="text-xs text-muted">
                Upload a CSV or Excel (.xlsx) file with your employee roster.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-selected hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="mt-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border -line-strong -line-strong p-3 text-xs font-medium text-status-lost-text"
              data-testid="import-error-banner"
            >
              {error}
            </div>
          )}

          {jobResult ? (
            /* Step 3: Result completion report */
            <div className="space-y-4 py-6 text-center" data-testid="import-result-summary">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full -line-strong text-status-won-text">
                <Check className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-semibold text-ink">Import completed</h3>
              <p className="text-sm text-muted">
                Added <span className="font-bold text-ink">{jobResult.successfulRows}</span> people with their cards.
                {jobResult.failedRows > 0 && (
                  <span className="text-status-lost-text"> ({jobResult.failedRows} rows skipped with errors)</span>
                )}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <a
                  href={`/api/imports/${jobResult.id}/report`}
                  download={`import_report_${jobResult.id}.csv`}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg border border-line-strong bg-selected px-4 py-2.5 text-sm font-medium text-ink hover:bg-selected"
                  data-testid="download-import-result-report"
                >
                  <Download className="h-4 w-4" /> Download report
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg bg-action px-6 py-2.5 font-medium text-on-action hover:bg-action-hover"
                >
                  Done
                </button>
              </div>
            </div>
          ) : !preview ? (
            /* Step 1: Upload and template download */
            <div className="space-y-4">
              <label
                htmlFor="employee-import-file-input"
                className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-selected p-6 text-center transition hover:border-ink/50 hover:bg-selected"
                data-testid="import-dropzone"
              >
                <UploadCloud className="h-10 w-10 text-ink" />
                <span className="mt-2 text-sm font-semibold text-ink">
                  {isLoading ? 'Checking your file…' : 'Choose a CSV or Excel file'}
                </span>
                <span className="mt-1 text-xs text-muted">Supports up to 5,000 employees (.csv, .xlsx)</span>
                <input
                  id="employee-import-file-input"
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={handleFileChange}
                  disabled={isLoading}
                  className="hidden"
                />
              </label>

              {/* Template Download Links */}
              <div className="flex items-center justify-between rounded-lg border border-line bg-selected p-3 text-xs text-muted">
                <span>Need a template? Download a sample spreadsheet:</span>
                <div className="flex gap-2">
                  <a
                    href={`/api/orgs/${tenantId}/seats/template?format=csv`}
                    download="employee_import_template.csv"
                    className="flex min-h-[44px] items-center gap-1 rounded bg-selected px-3 py-2 text-ink hover:bg-selected"
                    data-testid="download-csv-template"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </a>
                  <a
                    href={`/api/orgs/${tenantId}/seats/template?format=xlsx`}
                    download="employee_import_template.xlsx"
                    className="flex min-h-[44px] items-center gap-1 rounded bg-selected px-3 py-2 text-ink hover:bg-selected"
                    data-testid="download-xlsx-template"
                  >
                    <Download className="h-3.5 w-3.5" /> Excel
                  </a>
                </div>
              </div>
            </div>
          ) : (
            /* Step 2: Preview table and confirmation */
            <div className="space-y-4">
              <ImportPreviewTable preview={preview} />

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={sendInvites}
                    onChange={(e) => setSendInvites(e.target.checked)}
                    className="h-4 w-4 rounded border-line-strong bg-transparent text-ink focus:ring-action"
                    data-testid="send-invites-checkbox"
                  />
                  <span>Send each person their invite now</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="min-h-[44px] rounded-lg border border-line-strong px-4 py-2 text-xs font-medium text-ink hover:bg-selected"
                  >
                    Upload different file
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={isConfirming || preview.planCapacity.wouldExceed || preview.validRows === 0}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg bg-action px-5 py-2 text-xs font-bold text-on-action hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50"
                    data-testid="confirm-import-button"
                  >
                    {isConfirming && <Loader2 className="h-4 w-4 animate-spin" />}
                    Add {preview.validRows} {preview.validRows === 1 ? 'person' : 'people'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
