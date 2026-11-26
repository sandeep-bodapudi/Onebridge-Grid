'use client';

import React, { useState, useEffect } from 'react';
import { OpsGuard } from './ops-guard';
import { opsApi } from './ops-api';
import type { OpsSession } from './types';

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
    updatedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
  },
  {
    key: 'student_plan',
    description: 'Enables free verified student digital identity profiles and campus cards',
    enabled: false,
    allowedTenants: [],
    rolloutPercentage: 0,
    updatedBy: 'ops_super_admin',
    updatedAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
  },
];

const DEFAULT_OPS_SESSION: OpsSession = {
  personId: 'ops-admin-1',
  name: 'Sandeep Bodapudi',
  email: 'admin@onebridge.in',
  platformRoles: ['super_admin'],
  mfaVerified: true,
};

export interface FeatureFlagsPageProps {
  session?: OpsSession | null;
  initialFlags?: FeatureFlagItem[];
}

export function FeatureFlagsView({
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

  useEffect(() => {
    let active = true;
    async function loadFlags() {
      const live = await opsApi.listFeatureFlags();
      if (active && live && live.length > 0) {
        setFlags(live);
      }
    }
    loadFlags();
    return () => {
      active = false;
    };
  }, []);

  const filteredFlags = flags.filter(
    (f) =>
      f.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggle = async (key: string) => {
    const target = flags.find((f) => f.key === key);
    if (!target) return;
    const newEnabled = !target.enabled;
    await opsApi.setFeatureFlag(key, {
      description: target.description,
      enabled: newEnabled,
      allowedTenants: target.allowedTenants,
      rolloutPercentage: target.rolloutPercentage,
      updatedBy: session?.personId || 'ops_admin',
    });
    setFlags((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              enabled: newEnabled,
              updatedAt: new Date().toISOString(),
              updatedBy: session?.personId || 'ops_admin',
            }
          : f
      )
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKey.trim()) return;

    const tenantsArray = formTenants
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await opsApi.setFeatureFlag(formKey.trim(), {
      description: formDescription,
      enabled: formEnabled,
      allowedTenants: tenantsArray,
      rolloutPercentage: formRollout,
      updatedBy: session?.personId || 'ops_admin',
    });

    if (editingFlag) {
      setFlags((prev) =>
        prev.map((f) =>
          f.key === editingFlag.key
            ? {
                ...f,
                description: formDescription,
                enabled: formEnabled,
                allowedTenants: tenantsArray,
                rolloutPercentage: formRollout,
                updatedAt: new Date().toISOString(),
                updatedBy: session?.personId || 'ops_admin',
              }
            : f
        )
      );
    } else {
      setFlags((prev) => [
        ...prev,
        {
          key: formKey.trim(),
          description: formDescription.trim(),
          enabled: formEnabled,
          allowedTenants: tenantsArray,
          rolloutPercentage: formRollout,
          updatedAt: new Date().toISOString(),
          updatedBy: session?.personId || 'ops_admin',
        },
      ]);
    }

    resetForm();
  };

  const resetForm = () => {
    setEditingFlag(null);
    setIsCreating(false);
    setFormKey('');
    setFormDescription('');
    setFormEnabled(false);
    setFormTenants('');
    setFormRollout(100);
  };

  const startEdit = (flag: FeatureFlagItem) => {
    setEditingFlag(flag);
    setIsCreating(false);
    setFormKey(flag.key);
    setFormDescription(flag.description);
    setFormEnabled(flag.enabled);
    setFormTenants((flag.allowedTenants || []).join(', '));
    setFormRollout(flag.rolloutPercentage ?? 100);
  };

  return (
    <OpsGuard session={session} requiredRole="super_admin">
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#f2efe9] tracking-tight">Runtime Feature Flags</h1>
            <p className="text-xs text-[#a39fa2] mt-1">
              Toggle production capabilities, control tenant allowlists, and adjust canary percentage rollouts.
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setIsCreating(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-all shadow-md self-start md:self-auto"
          >
            + Create Flag
          </button>
        </div>

        <div className="flex items-center gap-4 bg-[#1a191a] border border-[#2d2b2d] p-3 rounded-xl">
          <input
            type="text"
            placeholder="Search flags by key or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#131213] border border-[#2d2b2d] text-xs text-[#f2efe9] rounded-lg px-3 py-2 focus:outline-none focus:border-[#f37021]"
          />
        </div>

        <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#d6d2d5]">
              <thead className="bg-[#131213] text-[#736f73] uppercase tracking-wider font-semibold border-b border-[#2d2b2d]">
                <tr>
                  <th className="py-3 px-4">Flag Key</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Rollout</th>
                  <th className="py-3 px-4">Tenants Allowlists</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2b2d]">
                {filteredFlags.map((flag) => (
                  <tr key={flag.key} className="hover:bg-[#201e20] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-[#f2efe9]">{flag.key}</td>
                    <td className="py-3 px-4 text-[#a39fa2] max-w-xs">{flag.description}</td>
                    <td className="py-3 px-4">
                      <button
                        role="switch"
                        aria-checked={flag.enabled}
                        onClick={() => handleToggle(flag.key)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold tracking-wide transition-all ${
                          flag.enabled
                            ? 'bg-emerald-950/70 border border-emerald-500/30 text-emerald-400'
                            : 'bg-rose-950/70 border border-rose-500/30 text-rose-400'
                        }`}
                      >
                        {flag.enabled ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono">{flag.rolloutPercentage ?? 100}%</td>
                    <td className="py-3 px-4">
                      {flag.allowedTenants && flag.allowedTenants.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {flag.allowedTenants.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded bg-[#252325] text-[#d6d2d5] text-[10px] font-mono border border-[#302e30]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#736f73] italic">All tenants</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => startEdit(flag)}
                        className="px-3 py-1.5 rounded-lg bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30] transition-all font-semibold"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {(isCreating || editingFlag) && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-[#f2efe9]">
                {editingFlag ? `Edit Feature Flag: ${editingFlag.key}` : 'Create Runtime Feature Flag'}
              </h2>
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[#a39fa2] mb-1 font-semibold">Flag Key</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingFlag}
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value)}
                    placeholder="e.g. nfc_wood_preview"
                    className="w-full bg-[#131213] border border-[#2d2b2d] text-[#f2efe9] rounded-lg px-3 py-2 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-[#a39fa2] mb-1 font-semibold">Description</label>
                  <textarea
                    required
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Explain what this feature flag gates..."
                    className="w-full bg-[#131213] border border-[#2d2b2d] text-[#f2efe9] rounded-lg px-3 py-2"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formEnabled}
                      onChange={(e) => setFormEnabled(e.target.checked)}
                      className="rounded accent-[#f37021]"
                    />
                    <span className="text-[#f2efe9] font-semibold">Enabled</span>
                  </label>
                </div>
                <div>
                  <label className="block text-[#a39fa2] mb-1 font-semibold">
                    Allowed Tenants (comma-separated, empty for all)
                  </label>
                  <input
                    type="text"
                    value={formTenants}
                    onChange={(e) => setFormTenants(e.target.value)}
                    placeholder="tenant-acme, tenant-bharat"
                    className="w-full bg-[#131213] border border-[#2d2b2d] text-[#f2efe9] rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[#a39fa2] mb-1 font-semibold">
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
                <div className="flex justify-end gap-2 pt-2 border-t border-[#2d2b2d]">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 rounded-xl bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#f37021] text-[#131213] font-bold hover:bg-[#ff7d2e]"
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

