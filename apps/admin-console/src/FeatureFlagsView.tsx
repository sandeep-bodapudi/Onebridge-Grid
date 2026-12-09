'use client';

import React, { useState } from 'react';
import { OpsGuard } from './ops-guard';
import { opsApi } from './ops-api';
import { useOpsList, errorText } from './use-ops-data';
import { LoadError } from './LoadError';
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

export function FeatureFlagsView({ session }: { session?: OpsSession | null }) {
  return (
    <OpsGuard session={session} requiredRole="super_admin">
      <FeatureFlagsBody />
    </OpsGuard>
  );
}

function FeatureFlagsBody() {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingFlag, setEditingFlag] = useState<FeatureFlagItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formKey, setFormKey] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formEnabled, setFormEnabled] = useState(false);
  const [formTenants, setFormTenants] = useState('');
  const [formRollout, setFormRollout] = useState(100);

  const { items: flags, error, reload } = useOpsList(opsApi.listFeatureFlags);
  const [saveError, setSaveError] = useState<string | null>(null);

  const filteredFlags = flags.filter(
    (f) =>
      f.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggle = async (key: string) => {
    const target = flags.find((f) => f.key === key);
    if (!target) return;
    setSaveError(null);
    try {
      await opsApi.setFeatureFlag(key, {
        description: target.description,
        enabled: !target.enabled,
        allowedTenants: target.allowedTenants,
        rolloutPercentage: target.rolloutPercentage,
      });
      reload();
    } catch (err) {
      setSaveError(errorText(err));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKey.trim()) return;

    const tenantsArray = formTenants
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSaveError(null);
    try {
      await opsApi.setFeatureFlag(formKey.trim(), {
        description: formDescription.trim(),
        enabled: formEnabled,
        allowedTenants: tenantsArray,
        rolloutPercentage: formRollout,
      });
    } catch (err) {
      setSaveError(errorText(err));
      return;
    }
    reload();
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
    <>
      <LoadError message={saveError ?? error} onRetry={reload} />
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">Runtime Feature Flags</h1>
            <p className="text-xs text-muted mt-1">
              Switch features on or off, choose which companies get them, and roll out to a share of companies first.
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setIsCreating(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-action text-on-action font-bold text-xs hover:bg-action-hover transition-all shadow-md self-start md:self-auto"
          >
            + Create Flag
          </button>
        </div>

        <div className="flex items-center gap-4 bg-surface border border-line p-3 rounded-xl">
          <input
            type="text"
            placeholder="Search flags by key or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-page border border-line text-xs text-ink rounded-lg px-3 py-2 focus:outline-none focus:border-ink"
          />
        </div>

        <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-ink">
              <thead className="bg-page text-muted uppercase tracking-wider font-semibold border-b border-line">
                <tr>
                  <th className="py-3 px-4">Flag Key</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Rollout</th>
                  <th className="py-3 px-4">Companies</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredFlags.map((flag) => (
                  <tr key={flag.key} className="hover:bg-selected transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-ink">{flag.key}</td>
                    <td className="py-3 px-4 text-muted max-w-xs">{flag.description}</td>
                    <td className="py-3 px-4">
                      <button
                        role="switch"
                        aria-checked={flag.enabled}
                        onClick={() => handleToggle(flag.key)}
                        className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide transition-all ${
                          flag.enabled
                            ? 'bg-status-won-bg border border-line-strong text-status-won-text'
                            : 'bg-status-lost-bg border border-line-strong text-status-lost-text'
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
                              className="px-2 py-0.5 rounded bg-selected text-ink text-xs font-mono border border-line"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted italic">All companies</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => startEdit(flag)}
                        className="px-3 py-1.5 rounded-lg bg-selected text-ink hover:bg-selected transition-all font-semibold"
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
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-surface border border-line rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
              <h2 className="text-base font-bold text-ink">
                {editingFlag ? `Edit Feature Flag: ${editingFlag.key}` : 'Create Runtime Feature Flag'}
              </h2>
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                <div>
                  <label className="block text-muted mb-1 font-semibold">Flag Key</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingFlag}
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value)}
                    placeholder="e.g. nfc_wood_preview"
                    className="w-full bg-page border border-line text-ink rounded-lg px-3 py-2 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1 font-semibold">Description</label>
                  <textarea
                    required
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Explain what this feature flag gates..."
                    className="w-full bg-page border border-line text-ink rounded-lg px-3 py-2"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formEnabled}
                      onChange={(e) => setFormEnabled(e.target.checked)}
                      className="rounded accent-action"
                    />
                    <span className="text-ink font-semibold">Enabled</span>
                  </label>
                </div>
                <div>
                  <label className="block text-muted mb-1 font-semibold">
                    Companies that get it (comma-separated, leave empty for all)
                  </label>
                  <input
                    type="text"
                    value={formTenants}
                    onChange={(e) => setFormTenants(e.target.value)}
                    placeholder="tenant-acme, tenant-bharat"
                    className="w-full bg-page border border-line text-ink rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1 font-semibold">
                    Rollout Percentage ({formRollout}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={formRollout}
                    onChange={(e) => setFormRollout(Number(e.target.value))}
                    className="w-full accent-action"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-line">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 rounded-xl bg-selected text-ink hover:bg-selected"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-action text-on-action font-bold hover:bg-action-hover"
                  >
                    Save Flag
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

