'use client';

import React, { useState, useEffect } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import type { TenantSummary } from '../../src/types';
import { opsApi } from '../../src/ops-api';

// Initial seed data for tenant directory inspection in ops console
const MOCK_TENANTS: TenantSummary[] = [
  {
    id: 'tenant-acme',
    businessId: 'IN-DL-2026-ACME9',
    name: 'Acme Technologies Pvt Ltd',
    slug: 'acme-tech',
    status: 'active',
    plan: 'Business',
    kybStatus: 'verified',
    seatsCount: 25,
    cardsCount: 22,
    createdAt: '2026-08-15T09:30:00.000Z',
  },
  {
    id: 'tenant-bharat',
    businessId: 'IN-MH-2026-BHRT1',
    name: 'Bharat Logistics & Express',
    slug: 'bharat-express',
    status: 'active',
    plan: 'Starter',
    kybStatus: 'pending',
    seatsCount: 5,
    cardsCount: 4,
    createdAt: '2026-09-01T11:15:00.000Z',
  },
  {
    id: 'tenant-zeta',
    businessId: 'IN-KA-2026-ZETA4',
    name: 'Zeta Consulting LLP',
    slug: 'zeta-consulting',
    status: 'suspended',
    plan: 'Enterprise',
    kybStatus: 'rejected',
    seatsCount: 80,
    cardsCount: 75,
    createdAt: '2026-07-20T14:45:00.000Z',
  },
];

function TenantsDirectoryBody() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tenants, setTenants] = useState<TenantSummary[]>(MOCK_TENANTS);
  const [selectedTenant, setSelectedTenant] = useState<TenantSummary | null>(null);
  const [_isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    opsApi.listTenants()
      .then((data) => {
        if (active && data && data.length > 0) {
          setTenants(data);
        }
      })
      .catch((e) => console.error('[TenantsDirectory] Failed to fetch live tenants', e))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Tenant Directory</h1>
          <p className="text-xs text-[#a39fa2] mt-1">
            Inspect companies, business IDs, KYB verification status, and seat allotments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Search by name, slug or Business ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-[#171617] border border-[#333133] rounded-xl px-3 py-2 text-xs text-[#f2efe9] placeholder-[#6b676a] focus:outline-none focus:border-[#f37021] w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#171617] border border-[#333133] rounded-xl px-3 py-2 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#d6d2d5]">
            <thead className="bg-[#141314] text-[#a39fa2] uppercase text-[10px] tracking-wider border-b border-[#2d2b2d]">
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
            <tbody className="divide-y divide-[#262426]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#858084]">
                    No tenants match the search filter.
                  </td>
                </tr>
              ) : (
                filtered.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-[#201e20] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#f2efe9]">{tenant.name}</div>
                      <div className="text-[11px] font-mono text-[#f37021] mt-0.5">{tenant.businessId}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-[#a39fa2]">
                      /{tenant.slug}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded bg-[#252325] border border-[#383638] text-[10px] font-medium">
                        {tenant.plan}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                          tenant.kybStatus === 'verified'
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                            : tenant.kybStatus === 'pending'
                            ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                            : 'bg-red-950/60 text-red-300 border-red-800'
                        }`}
                      >
                        {tenant.kybStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px]">
                      {tenant.seatsCount} seats / {tenant.cardsCount} cards
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                          tenant.status === 'active'
                            ? 'text-emerald-400'
                            : tenant.status === 'suspended'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        ● {tenant.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTenant(tenant)}
                        className="px-2.5 py-1 rounded-lg border border-[#383638] text-[#f2efe9] hover:bg-[#2e2c2e] transition-colors"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#1f1d1f] border border-[#333133] rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#333133] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#f2efe9]">{selectedTenant.name}</h3>
                <span className="text-xs font-mono text-[#f37021]">{selectedTenant.businessId}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTenant(null)}
                className="text-[#a39fa2] hover:text-[#f2efe9]"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#171617] p-3.5 rounded-xl border border-[#2e2c2e]">
              <div>
                <span className="text-[#858084] block">Tenant ID:</span>
                <span className="font-mono text-[#f2efe9]">{selectedTenant.id}</span>
              </div>
              <div>
                <span className="text-[#858084] block">Plan:</span>
                <span className="font-semibold text-[#f2efe9]">{selectedTenant.plan}</span>
              </div>
              <div>
                <span className="text-[#858084] block">KYB Status:</span>
                <span className="font-semibold text-[#f2efe9] capitalize">{selectedTenant.kybStatus}</span>
              </div>
              <div>
                <span className="text-[#858084] block">Seats Allocated:</span>
                <span className="font-semibold text-[#f2efe9]">{selectedTenant.seatsCount}</span>
              </div>
            </div>

            <div className="p-3 bg-[#151415] rounded-xl border border-[#292729] text-[11px] text-[#a39fa2] space-y-1">
              <span className="font-semibold text-[#f2efe9] block">Ops Safety Notice:</span>
              <p>
                All tenant inspections are logged with your reviewer ID and timestamp. Direct database mutations are strictly prohibited without a recorded support ticket reference.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedTenant(null)}
                className="px-4 py-2 rounded-xl border border-[#3e3c3e] text-xs font-medium hover:bg-[#2b292b]"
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
  const defaultOpsSession = {
    personId: 'ops-admin-1',
    name: 'Sandeep Bodapudi',
    email: 'admin@onebridge.in',
    platformRoles: ['ops_reviewer' as const, 'super_admin' as const],
    mfaVerified: true,
  };

  return (
    <OpsGuard session={defaultOpsSession}>
      <TenantsDirectoryBody />
    </OpsGuard>
  );
}
