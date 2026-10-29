'use client';

import React, { useState, useEffect } from 'react';
import type { PrivacySettings, ExportJob, DeletionRequest } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export function PrivacySettingsApp() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Privacy settings state
  const [settings, setSettings] = useState<PrivacySettings>({
    profileVisibility: 'members',
    indexable: false,
    appearInSearch: true,
    whoCanMessage: 'everyone',
    whoCanRequestCall: 'nobody',
    readReceipts: true,
    showOnline: true,
    showFollowLists: true,
  });

  // Export state
  const [exportsList, setExportsList] = useState<ExportJob[]>([]);
  const [requestingExport, setRequestingExport] = useState(false);

  // Deletion state
  const [deletionStatus, setDeletionStatus] = useState<DeletionRequest | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Grievance state
  const [grievanceCategory, setGrievanceCategory] = useState<'privacy' | 'data_correction' | 'content' | 'account' | 'other'>('privacy');
  const [grievanceText, setGrievanceText] = useState('');
  const [grievanceAck, setGrievanceAck] = useState<{ id: string; acknowledgedBy: string } | null>(null);
  const [submittingGrievance, setSubmittingGrievance] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [loadedSettings, exportsRes] = await Promise.all([
          apiClient.getPrivacySettings().catch(() => null),
          apiClient.listDataExports().catch(() => ({ items: [] })),
        ]);
        if (loadedSettings) setSettings(loadedSettings);
        if (exportsRes?.items) setExportsList(exportsRes.items);
      } catch (err: unknown) {
        console.error('Failed to load privacy data', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSaveSettings() {
    try {
      setSaving(true);
      setMessage(null);
      const updated = await apiClient.updatePrivacySettings(settings);
      setSettings(updated);
      setMessage({ type: 'success', text: 'Privacy preferences updated successfully.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update privacy settings';
      setMessage({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestExport() {
    try {
      setRequestingExport(true);
      setMessage(null);
      const job = await apiClient.requestDataExport();
      setExportsList((prev) => [job, ...prev]);
      setMessage({ type: 'success', text: 'Data export archive generated. Link is valid for 7 days.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to request data export';
      setMessage({ type: 'error', text: msg });
    } finally {
      setRequestingExport(false);
    }
  }

  async function handleScheduleDeletion() {
    if (!otpCode || otpCode.trim().length !== 6) {
      setMessage({ type: 'error', text: 'Please enter the 6-digit verification code.' });
      return;
    }
    try {
      setDeleting(true);
      setMessage(null);
      const res = await apiClient.scheduleAccountDeletion(otpCode.trim());
      setDeletionStatus(res);
      setShowDeleteModal(false);
      setOtpCode('');
      setMessage({
        type: 'success',
        text: `Account deletion scheduled. You have a 14-day statutory grace period until ${new Date(res.scheduledFor!).toLocaleDateString()} to cancel.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to schedule deletion';
      setMessage({ type: 'error', text: msg });
    } finally {
      setDeleting(false);
    }
  }

  async function handleCancelDeletion() {
    try {
      setDeleting(true);
      setMessage(null);
      const res = await apiClient.cancelAccountDeletion();
      setDeletionStatus(res);
      setMessage({ type: 'success', text: 'Account deletion has been cancelled.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel deletion';
      setMessage({ type: 'error', text: msg });
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmitGrievance() {
    if (!grievanceText.trim()) {
      setMessage({ type: 'error', text: 'Please enter details of your grievance.' });
      return;
    }
    try {
      setSubmittingGrievance(true);
      setMessage(null);
      const res = await apiClient.submitGrievance(grievanceCategory, grievanceText.trim());
      setGrievanceAck(res);
      setGrievanceText('');
      setMessage({
        type: 'success',
        text: `Grievance registered under ID ${res.id}. Statutory acknowledgment issued with response by ${new Date(res.acknowledgedBy).toLocaleString()}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit grievance';
      setMessage({ type: 'error', text: msg });
    } finally {
      setSubmittingGrievance(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f4efe6] p-8 flex items-center justify-center">
        <p className="text-stone-400">Loading privacy preferences...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131213] text-[#f4efe6] p-6 max-w-4xl mx-auto space-y-10">
      <header className="border-b border-stone-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight">Privacy & Data Rights</h1>
        <p className="text-stone-400 text-sm mt-1">
          Control your visibility, communication preferences, and exercise DPDP Act 2023 statutory rights.
        </p>
      </header>

      {message && (
        <div
          role="alert"
          className={`p-4 rounded-lg border text-sm flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
              : 'bg-rose-950/40 border-rose-700/60 text-rose-300'
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-stone-400 hover:text-stone-200 ml-4 font-mono text-xs"
          >
            DISMISS
          </button>
        </div>
      )}

      {/* SECTION 1: Privacy Controls */}
      <section className="bg-stone-900/60 border border-stone-800/80 rounded-xl p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-stone-100">Visibility & Network Settings</h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Configure how your profile and activity appear to other members and external crawlers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Profile Visibility */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-300">
              Profile Visible To
            </label>
            <select
              value={settings.profileVisibility}
              onChange={(e) =>
                setSettings({ ...settings, profileVisibility: e.target.value as 'members' | 'everyone' })
              }
              className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200 focus:outline-none focus:border-[#f37021]"
            >
              <option value="members">Signed-in members only (Default)</option>
              <option value="everyone">Everyone (Public web)</option>
            </select>
          </div>

          {/* Search Indexable */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-300">
              Search Engine Indexing
            </label>
            <select
              value={settings.indexable ? 'true' : 'false'}
              onChange={(e) =>
                setSettings({ ...settings, indexable: e.target.value === 'true' })
              }
              className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200 focus:outline-none focus:border-[#f37021]"
            >
              <option value="false">Off — Do not index my profile</option>
              <option value="true">On — Allow Google and search engines to index</option>
            </select>
          </div>

          {/* Who can message */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-300">
              Who Can Message Me
            </label>
            <select
              value={settings.whoCanMessage}
              onChange={(e) =>
                setSettings({ ...settings, whoCanMessage: e.target.value as 'everyone' | 'followed_and_verified' | 'nobody' })
              }
              className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200 focus:outline-none focus:border-[#f37021]"
            >
              <option value="everyone">Everyone (Stranger requests filterable)</option>
              <option value="followed_and_verified">People I follow and verified companies</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>

          {/* Who can request a call */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-300">
              Who Can Request a Call
            </label>
            <select
              value={settings.whoCanRequestCall}
              onChange={(e) =>
                setSettings({ ...settings, whoCanRequestCall: e.target.value as 'nobody' | 'followed' | 'verified_companies' })
              }
              className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200 focus:outline-none focus:border-[#f37021]"
            >
              <option value="nobody">Nobody (Default)</option>
              <option value="followed">People I follow</option>
              <option value="verified_companies">Verified companies only</option>
            </select>
          </div>
        </div>

        {/* Checkbox Toggles */}
        <div className="border-t border-stone-800 pt-5 space-y-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showOnline}
              onChange={(e) => setSettings({ ...settings, showOnline: e.target.checked })}
              className="h-4 w-4 rounded border-stone-700 bg-stone-950 text-[#f37021] focus:ring-[#f37021]"
            />
            <span className="text-sm text-stone-300">
              Show when I am online in messaging and profile (Presence)
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.readReceipts}
              onChange={(e) => setSettings({ ...settings, readReceipts: e.target.checked })}
              className="h-4 w-4 rounded border-stone-700 bg-stone-950 text-[#f37021] focus:ring-[#f37021]"
            />
            <span className="text-sm text-stone-300">
              Send read receipts when I view messages
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showFollowLists}
              onChange={(e) => setSettings({ ...settings, showFollowLists: e.target.checked })}
              className="h-4 w-4 rounded border-stone-700 bg-stone-950 text-[#f37021] focus:ring-[#f37021]"
            />
            <span className="text-sm text-stone-300">
              Show my followers and following lists on my public profile
            </span>
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#f37021] text-[#131213] font-semibold text-sm hover:bg-[#e06316] disabled:opacity-50 transition"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </section>

      {/* SECTION 2: Data Export */}
      <section className="bg-stone-900/60 border border-stone-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-stone-100">DPDP Data Export</h2>
            <p className="text-stone-400 text-xs mt-0.5">
              Download a complete archive of your profile, work history, consents, and privacy preferences.
            </p>
          </div>
          <button
            onClick={handleRequestExport}
            disabled={requestingExport}
            className="px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-medium transition disabled:opacity-50"
          >
            {requestingExport ? 'Generating Archive...' : 'Request New Export'}
          </button>
        </div>

        {exportsList.length > 0 ? (
          <div className="divide-y divide-stone-800/80 border border-stone-800/80 rounded-lg overflow-hidden">
            {exportsList.map((job) => (
              <div key={job.id} className="p-4 flex items-center justify-between bg-stone-950/40">
                <div>
                  <p className="text-sm font-medium text-stone-200 font-mono">{job.id}</p>
                  <p className="text-xs text-stone-400">
                    Requested on {new Date(job.requestedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs px-2.5 py-1 rounded font-medium capitalize ${
                      job.status === 'ready'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50'
                        : job.status === 'expired'
                        ? 'bg-stone-800 text-stone-400'
                        : 'bg-amber-950 text-amber-400 border border-amber-800/50'
                    }`}
                  >
                    {job.status}
                  </span>
                  {job.status === 'ready' && job.downloadUrl && (
                    <a
                      href={job.downloadUrl}
                      download
                      className="text-xs px-3 py-1.5 rounded bg-[#f37021] text-[#131213] font-semibold hover:bg-[#e06316] transition"
                    >
                      Download JSON
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-stone-500 italic">No previous export requests.</p>
        )}
      </section>

      {/* SECTION 3: Account Deletion */}
      <section className="bg-stone-900/60 border border-rose-900/40 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-rose-300">Account Deletion</h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Permanently delete your profile, media, and private records. A statutory 14-day grace period is provided.
          </p>
        </div>

        {deletionStatus?.status === 'scheduled' ? (
          <div className="p-4 rounded-lg bg-rose-950/40 border border-rose-800/60 text-sm text-rose-200 space-y-3">
            <p>
              Your account deletion is currently <strong>scheduled</strong> for execution on{' '}
              {new Date(deletionStatus.scheduledFor!).toLocaleDateString()}.
            </p>
            <button
              onClick={handleCancelDeletion}
              disabled={deleting}
              className="px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold"
            >
              Cancel Deletion Request
            </button>
          </div>
        ) : (
          <div>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="px-4 py-2 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-rose-100 text-sm font-medium transition"
            >
              Schedule Account Deletion
            </button>
          </div>
        )}

        {showDeleteModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-stone-900 border border-stone-800 rounded-xl max-w-md w-full p-6 space-y-4">
              <h3 className="text-lg font-bold text-stone-100">Confirm Account Deletion</h3>
              <p className="text-stone-300 text-xs leading-relaxed">
                To confirm, enter the 6-digit confirmation code. Your account will enter a 14-day statutory grace period during which you may cancel at any time.
              </p>
              <input
                type="text"
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full bg-stone-950 border border-stone-700 rounded-lg px-4 py-2.5 text-center font-mono text-lg tracking-widest text-stone-100 focus:outline-none focus:border-rose-500"
              />
              <div className="flex gap-3 justify-end pt-2">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 rounded-lg bg-stone-800 text-stone-300 text-xs font-medium hover:bg-stone-700"
                >
                  Cancel
                </button>
                <button
                  onClick={handleScheduleDeletion}
                  disabled={deleting}
                  className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {deleting ? 'Scheduling...' : 'Confirm Schedule'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: DPDP Statutory Grievance Redressal */}
      <section className="bg-stone-900/60 border border-stone-800/80 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-100">DPDP Grievance Redressal</h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Lodge a formal grievance with the Data Protection Officer under DPDP Act 2023 and IT Rules 2021.
          </p>
        </div>

        {grievanceAck && (
          <div className="p-4 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200 space-y-1">
            <p className="font-semibold">Statutory Acknowledgment Recorded</p>
            <p>Ticket Reference: <span className="font-mono">{grievanceAck.id}</span></p>
            <p>Acknowledgment Deadline: {new Date(grievanceAck.acknowledgedBy).toLocaleString()}</p>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-300">Category</label>
            <select
              value={grievanceCategory}
              onChange={(e) => setGrievanceCategory(e.target.value as 'privacy' | 'data_correction' | 'content' | 'account' | 'other')}
              className="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200 focus:outline-none focus:border-[#f37021]"
            >
              <option value="privacy">Privacy & Unauthorized Processing</option>
              <option value="data_correction">Data Correction / Rectification</option>
              <option value="content">Content Moderation & Harmful Content</option>
              <option value="account">Account Access / Suspension</option>
              <option value="other">Other Statutory Concern</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-300">Details of Grievance</label>
            <textarea
              rows={4}
              maxLength={3000}
              placeholder="Describe the nature of your grievance, relevant identifiers, and requested redressal..."
              value={grievanceText}
              onChange={(e) => setGrievanceText(e.target.value)}
              className="w-full bg-stone-950 border border-stone-700 rounded-lg p-3 text-sm text-stone-200 placeholder-stone-600 focus:outline-none focus:border-[#f37021]"
            />
            <p className="text-right text-xs text-stone-500">{grievanceText.length} / 3000</p>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSubmitGrievance}
              disabled={submittingGrievance}
              className="px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-medium transition disabled:opacity-50"
            >
              {submittingGrievance ? 'Submitting...' : 'Submit Grievance'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
