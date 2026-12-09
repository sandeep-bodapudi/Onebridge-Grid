import React, { useState } from 'react';
import type { InvoiceResponse } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface InvoicesTableProps {
  invoices: InvoiceResponse[];
}

export function InvoicesTable({ invoices }: InvoicesTableProps) {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  // The PDF needs the sign-in token, so a plain link cannot open it.
  const download = (inv: InvoiceResponse) => {
    setDownloadError(null);
    apiClient
      .downloadProtectedFile(apiClient.getInvoicePdfUrl(inv.id), `${inv.invoiceNumber}.pdf`)
      .catch((err: unknown) => setDownloadError(err instanceof Error ? err.message : 'Could not download the file. Try again.'));
  };

  if (!invoices || invoices.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface p-8 text-center text-muted">
        <p className="text-base">No invoices generated yet.</p>
        <p className="text-xs text-muted mt-1">
          Invoices will appear here automatically after your first subscription payment.
        </p>
      </div>
    );
  }

  const formatPaise = (paise: number) => {
    return `₹${(paise / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatTaxDetails = (inv: InvoiceResponse) => {
    if (inv.taxType === 'cgst_sgst') {
      const cgst = inv.cgstRate ?? 9;
      const sgst = inv.sgstRate ?? 9;
      return `CGST ${cgst}% + SGST ${sgst}%`;
    }
    const igst = inv.igstRate ?? 18;
    return `IGST ${igst}%`;
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      {downloadError ? (
        <p role="alert" className="px-6 py-3 text-sm text-ink">{downloadError}</p>
      ) : null}
      <table className="w-full text-left text-sm text-muted">
        <thead className="bg-surface text-xs text-muted border-b border-line">
          <tr>
            <th scope="col" className="px-6 py-4">Invoice #</th>
            <th scope="col" className="px-6 py-4">Date</th>
            <th scope="col" className="px-6 py-4">Tax Breakdown</th>
            <th scope="col" className="px-6 py-4">Amount</th>
            <th scope="col" className="px-6 py-4">Status</th>
            <th scope="col" className="px-6 py-4 text-right">Receipt / Tax Invoice</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {invoices.map((inv) => (
            <tr key={inv.id} className="hover:bg-surface transition-colors">
              <td className="px-6 py-4 font-mono font-medium text-ink">
                {inv.invoiceNumber}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-muted">
                {new Date(inv.issuedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className="text-xs text-muted font-mono">
                  {formatTaxDetails(inv)}
                </span>
              </td>
              <td className="px-6 py-4 font-semibold text-ink whitespace-nowrap">
                {formatPaise(inv.totalAmountPaise)}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    inv.status === 'paid'
                      ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                      : inv.status === 'credited'
                      ? 'bg-purple-950 text-purple-300 border border-purple-800'
                      : 'bg-selected text-muted border border-line'
                  }`}
                >
                  {inv.status}
                </span>
              </td>
              <td className="px-6 py-4 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => download(inv)}
                  className="inline-flex items-center justify-center min-h-[44px] px-3 py-1.5 rounded text-xs font-semibold text-ink hover:bg-selected transition-colors focus:outline-none focus:ring-2 focus:ring-action"
                  aria-label={`Download PDF for invoice ${inv.invoiceNumber}`}
                >
                  Download PDF
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
