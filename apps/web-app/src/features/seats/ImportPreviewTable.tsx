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
          className="rounded-lg border border-red-500/30 bg-red-950/20 p-4 text-red-200"
          data-testid="plan-capacity-alert"
        >
          <div className="flex items-center gap-2 font-semibold text-red-300">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <span>Plan seat limit exceeded</span>
          </div>
          <p className="mt-1 text-sm text-red-300/80">
            Your plan allows up to {planCapacity.allowed} seats. You currently have {planCapacity.current} seats, and
            uploading this file would create more seats than allowed. Upgrade your plan or remove excess rows to proceed.
          </p>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="import-summary-kpis">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <span className="text-xs text-white/60">Total rows</span>
          <p className="text-lg font-bold text-white">{totalRows}</p>
        </div>
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3">
          <span className="text-xs text-emerald-300">Valid</span>
          <p className="text-lg font-bold text-emerald-400">{validRows}</p>
        </div>
        <div className="rounded-lg border border-amber-500/20 bg-amber-950/20 p-3">
          <span className="text-xs text-amber-300">Warnings</span>
          <p className="text-lg font-bold text-amber-400">{warningRows}</p>
        </div>
        <div className="rounded-lg border border-red-500/20 bg-red-950/20 p-3">
          <span className="text-xs text-red-300">Errors</span>
          <p className="text-lg font-bold text-red-400">{invalidRows}</p>
        </div>
      </div>

      {/* Rows Table */}
      <div className="max-h-80 overflow-auto rounded-lg border border-white/10 bg-[#181718]">
        <table className="w-full text-left text-xs text-white/90">
          <thead className="sticky top-0 bg-[#1c1b1c] text-white/60">
            <tr>
              <th className="px-3 py-2.5 font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium">Designation</th>
              <th className="px-3 py-2.5 font-medium">Mobile</th>
              <th className="px-3 py-2.5 font-medium">Department</th>
              <th className="px-3 py-2.5 font-medium">Branch</th>
              <th className="px-3 py-2.5 font-medium">Status & Issues</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {previewRows.map((row: ImportPreviewRow) => {
              const hasErrors = row.errors && row.errors.length > 0;
              const hasWarnings = row.warnings && row.warnings.length > 0;

              return (
                <tr
                  key={row.rowNumber}
                  className={`hover:bg-white/[0.02] ${hasErrors ? 'bg-red-950/10' : ''}`}
                  data-testid={`import-row-${row.rowNumber}`}
                >
                  <td className="px-3 py-2 text-white/40">{row.rowNumber}</td>
                  <td className="px-3 py-2 font-medium text-white">{row.name || '—'}</td>
                  <td className="px-3 py-2 text-white/70">{row.designation || '—'}</td>
                  <td className="px-3 py-2 text-white/70">{row.mobile || '—'}</td>
                  <td className="px-3 py-2 text-white/70">{row.department || '—'}</td>
                  <td className="px-3 py-2 text-white/70">{row.branch || '—'}</td>
                  <td className="px-3 py-2">
                    {hasErrors ? (
                      <div className="space-y-1">
                        {row.errors.map((err, idx) => (
                          <span
                            key={idx}
                            role="status"
                            className="inline-flex items-center gap-1 rounded bg-red-900/40 px-1.5 py-0.5 text-[11px] font-medium text-red-300"
                            data-testid={`error-badge-${row.rowNumber}`}
                          >
                            <AlertCircle className="h-3 w-3 text-red-400" />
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
                            className="inline-flex items-center gap-1 rounded bg-amber-900/40 px-1.5 py-0.5 text-[11px] font-medium text-amber-300"
                            data-testid={`warning-badge-${row.rowNumber}`}
                          >
                            <AlertTriangle className="h-3 w-3 text-amber-400" />
                            {warn.column}: {warn.message}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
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
