'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import type { OpsSession } from '../../src/types';

export interface FeatureFlagItem {
  key: string;
  description: string;
  enabled: boolean;
  allowedTenants?: string[];
  rolloutPercentage?: number;
  updatedBy: string;
  updatedAt: string;
}

const DEFAULT_FLAGS: FeatureFlagItem[] = [
  {
    key: 'payment_after_first_card',
    description: 'Allow small businesses to design first card before upfront subscription payment',
    enabled: true,
    allowedTenants: [],
    rolloutPercentage: 100,
    updatedBy: 'ops_super_admin',
    updatedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
  {
    key: 'nfc_metal_preview',
    description: 'Enables QR-only matte black metal printed card preview in customer order wizard',
    enabled: true,
    allowedTenants: ['tenant-bharat', 'tenant-acme'],
    rolloutPercentage: 100,
    updatedBy: 'ops_super_admin',
    updatedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
  },
  {
    key: 'leads_export_csv',
    description: 'Allow tenant admins to bulk export leads gathered via visitor share-backs',
    enabled: false,
    allowedTenants: [],
    rolloutPercentage: 0,
    updatedBy: 'ops_super_admin',
    updatedAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
  },
  {
    key: 'high_volume_discounts',
    description: 'Enables 20% discount on 250+ NFC card orders with direct enterprise billing',
    enabled: true,
    allowedTenants: [],
    rolloutPercentage: 50,
    updatedBy: 'ops_super_admin',
    updatedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
  },
];

const DEFAULT_OPS_SESSION: OpsSession = {
  personId: 'admin-super-001',
  email: 'superadmin@onebridge.in',
  name: 'Super Admin',
  platformRoles: ['super_admin'],
  mfaVerified: true,
};

export interface FeatureFlagsPageProps {
  session?: OpsSession | null;
  initialFlags?: FeatureFlagItem[];
}

export default function FeatureFlagsPage({
  session = DEFAULT_OPS_SESSION,
  initialFlags = DEFAULT_FLAGS,
}: FeatureFlagsPageProps) {
  const [flags, setFlags] = useState<FeatureFlagItem[]>(initialFlags);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingFlag, setEditingFlag] = useState<FeatureFlagItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formKey, setFormKey] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formEnabled, setFormEnabled] = useState(false);
  const [formTenants, setFormTenants] = useState('');
  const [formRollout, setFormRollout] = useState(100);

  const filteredFlags = flags.filter(
    (f) =>
      f.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggle = (key: string) => {
    setFlags((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              enabled: !f.enabled,
              updatedAt: new Date().toISOString(),
              updatedBy: session?.name || 'super_admin',
            }
          : f
      )
    );
  };

  const handleOpenEdit = (flag: FeatureFlagItem) => {
    setEditingFlag(flag);
    setFormKey(flag.key);
    setFormDescription(flag.description);
    setFormEnabled(flag.enabled);
    setFormTenants((flag.allowedTenants || []).join(', '));
    setFormRollout(flag.rolloutPercentage ?? 100);
    setIsCreating(false);
  };

  const handleOpenCreate = () => {
    setEditingFlag(null);
    setFormKey('');
    setFormDescription('');
    setFormEnabled(false);
    setFormTenants('');
    setFormRollout(100);
    setIsCreating(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKey.trim()) return;

    const tenantsArray = formTenants
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const updatedItem: FeatureFlagItem = {
      key: formKey.trim(),
      description: formDescription.trim(),
      enabled: formEnabled,
      allowedTenants: tenantsArray,
      rolloutPercentage: Number(formRollout),
      updatedBy: session?.name || 'super_admin',
      updatedAt: new Date().toISOString(),
    };

    if (isCreating) {
      setFlags((prev) => [updatedItem, ...prev.filter((f) => f.key !== updatedItem.key)]);
    } else {
      setFlags((prev) => prev.map((f) => (f.key === updatedItem.key ? updatedItem : f)));
    }

    setEditingFlag(null);
    setIsCreating(false);
  };

  return (
    <OpsGuard session={session} requiredRole="super_admin">
      <div className="p-8 max-w-7xl mx-auto space-y-8 font-sans">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-6">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-2xl">🚩</span>
              <h1 className="text-2xl font-bold tracking-tight text-[#f2efe9]">Runtime Feature Flags</h1>
            </div>
            <p className="text-sm text-[#a39fa2] mt-1">
              Dynamic operational flags, tenant-targeted features, and canary percentage rollouts. Cached with 30s TTL.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleOpenCreate}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-semibold text-sm hover:bg-[#ff7d2e] transition-colors shadow-md flex items-center gap-2"
            >
              <span className="text-lg leading-none">+</span> Create Flag
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#a39fa2]">🔍</span>
            <input
              type="text"
              placeholder="Search flags by key or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-[#1a181a] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9] placeholder-[#736f72] focus:outline-none focus:border-[#f37021] transition-colors min-h-[44px]"
            />
          </div>
        </div>

        {/* Flags List Table */}
        <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2d2b2d] bg-[#201e20] text-[11px] font-bold text-[#a39fa2] uppercase tracking-wider">
                  <th className="py-4 px-6">Flag Key & Description</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6">Rollout %</th>
                  <th className="py-4 px-6">Targeted Tenants</th>
                  <th className="py-4 px-6">Last Updated</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2b2d] text-sm">
                {filteredFlags.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#a39fa2]">
                      No feature flags found matching &ldquo;{searchTerm}&rdquo;
                    </td>
                  </tr>
                ) : (
                  filteredFlags.map((flag) => (
                    <tr key={flag.key} className="hover:bg-[#201e20]/50 transition-colors">
                      <td className="py-4 px-6 max-w-md">
                        <div className="font-mono font-bold text-sm text-[#f2efe9] flex items-center gap-2">
                          <span>{flag.key}</span>
                        </div>
                        <p className="text-xs text-[#a39fa2] mt-1 leading-relaxed">
                          {flag.description}
                        </p>
                      </td>

                      <td className="py-4 px-6">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={flag.enabled}
                          onClick={() => handleToggle(flag.key)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                            flag.enabled ? 'bg-[#f37021]' : 'bg-[#3e3c3e]'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-[#131213] transition-transform ${
                              flag.enabled ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>

                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#f2efe9]">
                            {flag.rolloutPercentage ?? 100}%
                          </span>
                          <div className="w-16 h-1.5 bg-[#2d2b2d] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#f37021]"
                              style={{ width: `${flag.rolloutPercentage ?? 100}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6">
                        {flag.allowedTenants && flag.allowedTenants.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {flag.allowedTenants.map((tenant) => (
                              <span
                                key={tenant}
                                className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#2b292b] text-[#f2efe9] border border-[#3e3c3e]"
                              >
                                {tenant}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#a39fa2] italic">Global (All Tenants)</span>
                        )}
                      </td>

                      <td className="py-4 px-6 text-xs text-[#a39fa2]">
                        <div>{new Date(flag.updatedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                        <div className="text-[11px] text-[#736f72]">by {flag.updatedBy}</div>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => handleOpenEdit(flag)}
                          className="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-[#3e3c3e] text-xs font-medium text-[#f2efe9] hover:bg-[#2a282a] transition-colors"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Create / Edit Flag */}
        {(isCreating || editingFlag) && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#1f1d1f] border border-[#3e3c3e] rounded-2xl p-6 max-w-lg w-full space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-4">
                <h3 className="text-lg font-bold text-[#f2efe9]">
                  {isCreating ? 'Create Runtime Feature Flag' : `Edit Flag: ${editingFlag?.key}`}
                </h3>
                <button
                  onClick={() => {
                    setEditingFlag(null);
                    setIsCreating(false);
                  }}
                  className="text-[#a39fa2] hover:text-[#f2efe9] text-xl leading-none"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                    Flag Key
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isCreating}
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value)}
                    placeholder="e.g. nfc_wood_preview"
                    className="w-full px-4 py-2 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm font-mono text-[#f2efe9] disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Explain what this feature flag gates..."
                    className="w-full px-4 py-2 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
                  />
                </div>

                <div className="flex items-center justify-between py-2 border-y border-[#2d2b2d]">
                  <div>
                    <div className="text-sm font-semibold text-[#f2efe9]">Enabled Globally</div>
                    <div className="text-xs text-[#a39fa2]">Master switch for this flag</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formEnabled}
                    onClick={() => setFormEnabled(!formEnabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                      formEnabled ? 'bg-[#f37021]' : 'bg-[#3e3c3e]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-[#131213] transition-transform ${
                        formEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                    Rollout Percentage ({formRollout}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={formRollout}
                    onChange={(e) => setFormRollout(Number(e.target.value))}
                    className="w-full accent-[#f37021]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                    Tenant Allowlist (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formTenants}
                    onChange={(e) => setFormTenants(e.target.value)}
                    placeholder="e.g. tenant-acme, tenant-himalaya (leave empty for all)"
                    className="w-full px-4 py-2 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm font-mono text-[#f2efe9]"
                  />
                  <p className="text-[11px] text-[#736f72] mt-1">
                    If set, only tenants in this list will evaluate to true.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#2d2b2d]">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFlag(null);
                      setIsCreating(false);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#3e3c3e] text-sm text-[#f2efe9] hover:bg-[#2b292b]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#f37021] text-[#131213] font-semibold text-sm hover:bg-[#ff7d2e]"
                  >
                    Save Flag
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </OpsGuard>
  );
}
