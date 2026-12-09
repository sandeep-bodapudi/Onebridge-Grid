'use client';

import React from 'react';
import type { ImportPreviewResponse, ImportPreviewRow } from '@onebridge/api-contracts';
import { AlertTriangle, CheckCircle, AlertCircle } from 'lucide-react';

export interface ImportPreviewTableProps {
  preview: ImportPreviewResponse;
  className?: string;
}

export const ImportPreviewTable: React.FC<ImportPreviewTableProps> = ({ preview, className = '' }) => {
  const { planCapacity, previewRows, validRows, invalidRows, warningRows, totalRows } = preview;

  return (
    <div className={`space-y-4 ${className}`} data-testid="import-preview-table-container">
      {/* Plan capacity alert if over limit */}
      {planCapacity.wouldExceed && (
        <div
          role="alert"
          className="rounded-lg border -line-strong -line-strong p-4 text-status-lost-text"
          data-testid="plan-capacity-alert"
        >
          <div className="flex items-center gap-2 font-semibold text-status-lost-text">
            <AlertCircle className="h-5 w-5 text-status-lost-text" />
            <span>This is more cards than your plan allows</span>
          </div>
          <p className="mt-1 text-sm text-status-lost-text">
            Your plan allows {planCapacity.allowed} cards. You have {planCapacity.current}, and
            this file would add more than that. Upgrade your plan or remove some rows to continue.
          </p>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="import-summary-kpis">
        <div className="rounded-lg border border-line bg-selected p-3">
          <span className="text-xs text-muted">Total rows</span>
          <p className="text-lg font-bold text-ink">{totalRows}</p>
        </div>
        <div className="rounded-lg border -line-strong -line-strong p-3">
          <span className="text-xs text-status-won-text">Valid</span>
          <p className="text-lg font-bold text-status-won-text">{validRows}</p>
        </div>
        <div className="rounded-lg border -line-strong -line-strong p-3">
          <span className="text-xs text-status-lost-text">Warnings</span>
          <p className="text-lg font-bold text-status-lost-text">{warningRows}</p>
        </div>
        <div className="rounded-lg border -line-strong -line-strong p-3">
          <span className="text-xs text-status-lost-text">Errors</span>
          <p className="text-lg font-bold text-status-lost-text">{invalidRows}</p>
        </div>
      </div>

      {/* Rows Table */}
      <div tabIndex={0} role="region" aria-label="Rows to import" className="max-h-80 overflow-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-xs text-ink">
          <thead className="sticky top-0 bg-surface text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium">Role</th>
              <th className="px-3 py-2.5 font-medium">Mobile</th>
              <th className="px-3 py-2.5 font-medium">Department</th>
              <th className="px-3 py-2.5 font-medium">Branch</th>
              <th className="px-3 py-2.5 font-medium">What to fix</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {previewRows.map((row: ImportPreviewRow) => {
              const hasErrors = row.errors && row.errors.length > 0;
              const hasWarnings = row.warnings && row.warnings.length > 0;

              return (
                <tr
                  key={row.rowNumber}
                  className={`hover:bg-selected ${hasErrors ? '-line-strong' : ''}`}
                  data-testid={`import-row-${row.rowNumber}`}
                >
                  <td className="px-3 py-2 text-muted">{row.rowNumber}</td>
                  <td className="px-3 py-2 font-medium text-ink">{row.name || '—'}</td>
                  <td className="px-3 py-2 text-muted">{row.designation || '—'}</td>
                  <td className="px-3 py-2 text-muted">{row.mobile || '—'}</td>
                  <td className="px-3 py-2 text-muted">{row.department || '—'}</td>
                  <td className="px-3 py-2 text-muted">{row.branch || '—'}</td>
                  <td className="px-3 py-2">
                    {hasErrors ? (
                      <div className="space-y-1">
                        {row.errors.map((err, idx) => (
                          <span
                            key={idx}
                            role="status"
                            className="inline-flex items-center gap-1 rounded -line-strong px-1.5 py-0.5 text-[11px] font-medium text-status-lost-text"
                            data-testid={`error-badge-${row.rowNumber}`}
                          >
                            <AlertCircle className="h-3 w-3 text-status-lost-text" />
                            {err.column}: {err.message}
                          </span>
                        ))}
                      </div>
                    ) : hasWarnings ? (
                      <div className="space-y-1">
                        {row.warnings.map((warn, idx) => (
                          <span
                            key={idx}
                            role="status"
                            className="inline-flex items-center gap-1 rounded -line-strong px-1.5 py-0.5 text-[11px] font-medium text-status-lost-text"
                            data-testid={`warning-badge-${row.rowNumber}`}
                          >
                            <AlertTriangle className="h-3 w-3 text-status-lost-text" />
                            {warn.column}: {warn.message}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-status-won-text">
                        <CheckCircle className="h-3 w-3" />
                        Valid
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
