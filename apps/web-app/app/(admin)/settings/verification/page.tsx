'use client';

import React, { useState } from 'react';
import { Button, EmptyState, Input, PageHeader, StatusChip } from '@onebridge/ui-kit';
import { apiClient } from '../../../../src/api-client';
import { useAdmin } from '../../../../src/shell/AdminFrame';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function VerificationSettingsPage() {
  const { isAdmin, org, setOrg, tenantId } = useAdmin();
  const [gstin, setGstin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!isAdmin) return <EmptyState message="Only owners and admins can see business verification." />;
  const verified = Boolean(org?.verifiedBadge);

  const save = async () => {
    const value = gstin.trim().toUpperCase();
    if (!GSTIN_REGEX.test(value)) {
      setError('Enter the 15-character GSTIN, like 27ABCDE1234F1Z5.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      setOrg(await apiClient.updateOrganization(tenantId, { gstin: value }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not save your GSTIN. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="verification-page">
      <PageHeader title="Business verification" subtitle="A Verified badge tells customers your company is real. It shows on every card and on your website." />
      <section className="rounded-2xl bg-surface border border-line p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold text-ink">Your status</h2>
          <StatusChip status={verified ? 'success' : org?.gstin ? 'warning' : 'info'}>{verified ? 'Verified' : org?.gstin ? 'In review' : 'Not started'}</StatusChip>
        </div>
        {verified ? (
          <p className="text-base text-muted">Your company is verified. Nothing more to do.</p>
        ) : org?.gstin ? (
          <p className="text-base text-muted">We have your GSTIN ({org.gstin}) and are checking it. We will tell you here and by notification when it is done.</p>
        ) : (
          <div className="space-y-3 max-w-md">
            <p className="text-base text-muted">Add your company’s GSTIN to start. Your cards and website keep working while we check.</p>
            <div>
              <label htmlFor="verify-gstin" className="block text-sm font-bold text-ink mb-1">
                GSTIN
              </label>
              <Input
                id="verify-gstin"
                className="font-mono uppercase"
                maxLength={15}
                value={gstin}
                hasError={Boolean(error)}
                aria-describedby={error ? 'verify-gstin-error' : undefined}
                onChange={(e) => {
                  setGstin(e.target.value.toUpperCase());
                  setError(null);
                }}
              />
              {error ? (
                <p id="verify-gstin-error" role="alert" className="text-sm font-semibold text-status-lost-text mt-1">
                  {error}
                </p>
              ) : null}
            </div>
            <Button variant="primary" onClick={() => void save()} isLoading={saving}>
              Save GSTIN
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
