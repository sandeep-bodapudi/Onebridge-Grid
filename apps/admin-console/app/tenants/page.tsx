'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import type { TenantSummary } from '../../src/types';
import { opsApi } from '../../src/ops-api';
import { useOpsList } from '../../src/use-ops-data';
import { LoadError } from '../../src/LoadError';

function TenantsDirectoryBody() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedTenant, setSelectedTenant] = useState<TenantSummary | null>(null);
  const { items: tenants, error, reload } = useOpsList(opsApi.listTenants);

  const filtered = tenants.filter((t) => {
    const matchesSearch =
      !search ||
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase()) ||
      t.businessId.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <LoadError message={error} onRetry={reload} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Tenant Directory</h1>
          <p className="text-xs text-muted mt-1">
            Inspect companies, business IDs, KYB verification status, and seat allotments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Search by name, slug or Business ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-surface border border-line-strong rounded-xl px-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-ink w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-surface border border-line-strong rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:border-ink"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-ink">
            <thead className="bg-surface text-muted uppercase text-xs tracking-wider border-b border-line">
              <tr>
                <th className="px-5 py-3.5">Company / Business ID</th>
                <th className="px-5 py-3.5">Slug</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">KYB Status</th>
                <th className="px-5 py-3.5">Seats / Cards</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-muted">
                    {error ? null : 'No tenants match the search filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-selected transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-ink">{tenant.name}</div>
                      <div className="text-xs font-mono text-ink mt-0.5">{tenant.businessId}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted">
                      /{tenant.slug}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded bg-selected border border-line-strong text-xs font-medium">
                        {tenant.plan}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium border ${
                          tenant.kybStatus === 'verified'
                            ? 'bg-status-won-bg text-status-won-text border-line-strong'
                            : tenant.kybStatus === 'pending'
                            ? 'bg-status-lost-bg text-status-lost-text border-line-strong'
                            : 'bg-status-lost-bg text-status-lost-text border-line-strong'
                        }`}
                      >
                        {tenant.kybStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">
                      {tenant.seatsCount} seats / {tenant.cardsCount} cards
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          tenant.status === 'active'
                            ? 'text-status-won-text'
                            : tenant.status === 'suspended'
                            ? 'text-status-lost-text'
                            : 'text-status-lost-text'
                        }`}
                      >
                        ● {tenant.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTenant(tenant)}
                        className="px-2.5 py-1 rounded-lg border border-line-strong text-ink hover:bg-selected transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Tenant Modal */}
      {selectedTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
          <div className="bg-surface border border-line-strong rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-strong pb-3">
              <div>
                <h3 className="text-lg font-bold text-ink">{selectedTenant.name}</h3>
                <span className="text-xs font-mono text-ink">{selectedTenant.businessId}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTenant(null)}
                className="text-muted hover:text-ink"
               aria-label="Close">Close</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-surface p-3.5 rounded-xl border border-line">
              <div>
                <span className="text-muted block">Tenant ID:</span>
                <span className="font-mono text-ink">{selectedTenant.id}</span>
              </div>
              <div>
                <span className="text-muted block">Plan:</span>
                <span className="font-semibold text-ink">{selectedTenant.plan}</span>
              </div>
              <div>
                <span className="text-muted block">KYB Status:</span>
                <span className="font-semibold text-ink capitalize">{selectedTenant.kybStatus}</span>
              </div>
              <div>
                <span className="text-muted block">Seats Allocated:</span>
                <span className="font-semibold text-ink">{selectedTenant.seatsCount}</span>
              </div>
            </div>

            <div className="p-3 bg-selected rounded-xl border border-line text-xs text-muted space-y-1">
              <span className="font-semibold text-ink block">Ops Safety Notice:</span>
              <p>
                All tenant inspections are logged with your reviewer ID and timestamp. Direct database mutations are strictly prohibited without a recorded support ticket reference.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedTenant(null)}
                className="px-4 py-2 rounded-xl border border-line-strong text-xs font-medium hover:bg-selected"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TenantsPage() {
  return (
    <OpsGuard requiredRole="ops_reviewer">
      <TenantsDirectoryBody />
    </OpsGuard>
  );
}
