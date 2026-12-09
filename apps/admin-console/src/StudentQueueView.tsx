'use client';

import React, { useState } from 'react';
import { OpsGuard } from './ops-guard';
import type { OpsSession } from './types';
import type { StudentVerification } from '@onebridge/api-contracts';
import { opsApi } from './ops-api';
import { useOpsList, errorText } from './use-ops-data';
import { LoadError } from './LoadError';

export function StudentQueueView({ session }: { session?: OpsSession }) {
  return (
    <OpsGuard session={session} requiredRole="ops_reviewer">
      <StudentQueueBody />
    </OpsGuard>
  );
}

function StudentQueueBody() {
  const [selectedItem, setSelectedItem] = useState<StudentVerification | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSeniorReviewOnly, setFilterSeniorReviewOnly] = useState<boolean>(false);
  const [rejectionModalItem, setRejectionModalItem] = useState<StudentVerification | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { items: queue, setItems: setQueue, error, reload } = useOpsList(() => opsApi.listStudentQueue(filterStatus), [filterStatus]);

  const filteredQueue = queue.filter((item) => {
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    if (filterSeniorReviewOnly && !item.needsSeniorReview) return false;
    return true;
  });

  const handleApprove = async (id: string) => {
    const target = queue.find((s) => s.id === id);
    if (!target) return;

    // The Student ID is issued by the server, never made up here.
    let decided: StudentVerification | undefined;
    try {
      decided = await opsApi.decideStudent(id, 'approved');
    } catch (err) {
      setFeedback(errorText(err));
      return;
    }

    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'approved',
              studentId: decided?.studentId ?? item.studentId,
              reviewedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    setFeedback(`Approved student verification for ${target.institution}.${decided?.studentId ? ` Issued Student ID: ${decided.studentId}` : ''}`);
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const handleRejectConfirm = async () => {
    if (!rejectionModalItem || !rejectionReason.trim()) return;

    try {
      await opsApi.decideStudent(rejectionModalItem.id, 'rejected', rejectionReason.trim());
    } catch (err) {
      setFeedback(errorText(err));
      return;
    }

    setQueue((prev) =>
      prev.map((item) =>
        item.id === rejectionModalItem.id
          ? {
              ...item,
              status: 'rejected',
              rejectionReason: rejectionReason.trim(),
              reviewedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    setFeedback(`Rejected student verification for ${rejectionModalItem.institution}.`);
    setRejectionModalItem(null);
    setRejectionReason('');
    if (selectedItem?.id === rejectionModalItem.id) setSelectedItem(null);
  };

  return (
    <>
      <LoadError message={error} onRetry={reload} />
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">Student Verification Queue</h1>
            <p className="text-xs text-muted mt-1">
              F27 Student Plan: Review college credentials, audit secondary proofs for institutions lacking official domains, and issue student identity.
            </p>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 bg-status-won-bg border border-line-strong rounded-xl text-status-won-text text-xs flex items-center justify-between">
            <span>{feedback}</span>
            <button
              onClick={() => setFeedback(null)}
              className="text-status-won-text text-sm font-bold min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Dismiss feedback"
            >Close</button>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="student-status-filter" className="sr-only">Filter by status</label>
            <select
              id="student-status-filter"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-surface border border-line-strong text-ink rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-ink min-h-[44px]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              onClick={() => setFilterSeniorReviewOnly(!filterSeniorReviewOnly)}
              className={`px-3 py-2 rounded-lg font-semibold border transition-all min-h-[44px] flex items-center gap-1.5 ${
                filterSeniorReviewOnly
                  ? 'bg-status-lost-bg text-status-lost-text border-line-strong'
                  : 'bg-surface text-muted border-line-strong hover:text-ink'
              }`}
            >
              <span aria-hidden="true">!</span>
              <span>Senior Review Only</span>
            </button>
          </div>

          <div className="text-muted text-xs">
            Showing <span className="text-ink font-bold">{filteredQueue.length}</span> applications
          </div>
        </div>

        {/* Table */}
        <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-ink">
              <thead className="bg-page text-muted uppercase tracking-wider font-semibold border-b border-line">
                <tr>
                  <th className="py-3 px-4">Institution & Course</th>
                  <th className="py-3 px-4">Verification Route</th>
                  <th className="py-3 px-4">Graduation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-selected transition-colors">
                    <td className="py-3 px-4 font-semibold text-ink">
                      <div>{item.institution}</div>
                      <div className="text-xs text-muted font-normal">{item.course}</div>
                      {item.studentId && (
                        <div className="text-xs font-mono text-ink mt-0.5 font-bold">
                          ID: {item.studentId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {item.collegeEmailVerified ? (
                        <div className="text-status-won-text font-mono text-xs flex items-center gap-1">
                          <span aria-hidden="true">Yes</span>
                          <span>{item.collegeEmail}</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="text-status-lost-text font-medium text-xs">No official email domain</div>
                          {item.needsSeniorReview && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-xs font-bold uppercase bg-status-lost-bg text-status-lost-text border border-line-strong">
                              SENIOR REVIEW REQUIRED
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono">{item.expectedGraduationYear}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                          item.status === 'approved'
                            ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                            : item.status === 'rejected'
                            ? 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                            : 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedItem(item)}
                        className="px-3 py-2 rounded-lg bg-selected text-ink hover:bg-selected font-semibold min-h-[44px]"
                      >
                        Review
                      </button>
                      {item.status === 'pending_review' && (
                        <>
                          <button
                            onClick={() => handleApprove(item.id)}
                            className="px-3 py-2 rounded-lg bg-status-won-bg hover:bg-status-won-bg text-ink font-semibold min-h-[44px]"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectionModalItem(item)}
                            className="px-3 py-2 rounded-lg bg-status-lost-bg hover:bg-status-lost-bg border border-line-strong text-status-lost-text font-semibold min-h-[44px]"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inspection Modal */}
        {selectedItem && (
          <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
            <div className="bg-surface border border-line rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-bold text-ink">Student Application Inspection</h2>
                  <p className="text-xs text-muted mt-0.5">{selectedItem.institution} • {selectedItem.course}</p>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="text-muted hover:text-ink text-base p-2 min-h-[44px] min-w-[44px]"
                  aria-label="Close modal"
                >Close</button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-page p-4 rounded-xl border border-line">
                  <div>
                    <span className="text-muted block">Person ID</span>
                    <span className="text-ink font-mono">{selectedItem.personId}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Expected Graduation</span>
                    <span className="text-ink font-mono">{selectedItem.expectedGraduationYear}</span>
                  </div>
                  <div>
                    <span className="text-muted block">College Email</span>
                    <span className="text-ink font-mono">
                      {selectedItem.collegeEmail || 'None (Fallback Proof)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">DPDP Consent</span>
                    <span className="text-status-won-text font-mono">Recorded (Version: {selectedItem.dpdpNoticeVersion})</span>
                  </div>
                </div>

                {selectedItem.needsSeniorReview && (
                  <div className="p-3 bg-status-lost-bg border border-line-strong rounded-xl text-status-lost-text">
                    <span className="font-bold block mb-0.5">Needs a senior reviewer</span>
                    <span>This applicant belongs to an institution without an official college email domain. Verify second proof (bonafide certificate or fee receipt) before approval.</span>
                  </div>
                )}

                {/* Document Previews */}
                <div className="space-y-2">
                  <h3 className="font-bold text-ink">Attached Documents</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedItem.idDocumentUrl && (
                      <div className="p-3 bg-page border border-line rounded-xl space-y-1">
                        <span className="text-muted font-semibold block">Front ID Document</span>
                        <a
                          href={selectedItem.idDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ink hover:underline font-mono text-xs break-all block min-h-[44px] flex items-center"
                        >
                          View ID Front (opens in a new tab)
                        </a>
                      </div>
                    )}
                    {selectedItem.idBackDocumentUrl && (
                      <div className="p-3 bg-page border border-line rounded-xl space-y-1">
                        <span className="text-muted font-semibold block">Back ID Document</span>
                        <a
                          href={selectedItem.idBackDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ink hover:underline font-mono text-xs break-all block min-h-[44px] flex items-center"
                        >
                          View ID Back (opens in a new tab)
                        </a>
                      </div>
                    )}
                    {selectedItem.secondProofDocumentUrl && (
                      <div className="p-3 bg-page border border-line-strong rounded-xl space-y-1 md:col-span-2">
                        <span className="text-status-lost-text font-semibold block">Fallback Secondary Proof (Bonafide / Receipt)</span>
                        <a
                          href={selectedItem.secondProofDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ink hover:underline font-mono text-xs break-all block min-h-[44px] flex items-center"
                        >
                          View Secondary Document (opens in a new tab)
                        </a>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted italic">
                    DPDP Compliance: Document links are strictly scrubbed 30 days after decision.
                  </p>
                </div>
              </div>

              {selectedItem.status === 'pending_review' && (
                <div className="flex justify-end gap-3 pt-4 border-t border-line">
                  <button
                    onClick={() => setRejectionModalItem(selectedItem)}
                    className="px-4 py-2 rounded-xl bg-status-lost-bg hover:bg-status-lost-bg border border-line-strong text-status-lost-text font-semibold min-h-[44px]"
                  >
                    Reject Application
                  </button>
                  <button
                    onClick={() => handleApprove(selectedItem.id)}
                    className="px-4 py-2 rounded-xl bg-action hover:bg-action-hover text-on-action font-bold min-h-[44px]"
                  >
                    Approve Student Plan
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Rejection Reason Modal */}
        {rejectionModalItem && (
          <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
            <div className="bg-surface border border-line rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-status-lost-text">Reject Student Application</h2>
              <p className="text-xs text-muted">
                Provide an explicit audit reason for rejecting {rejectionModalItem.institution}. This will be communicated to the applicant.
              </p>

              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason (e.g. Expired ID card, blurred name, illegible bonafide letter)"
                className="w-full bg-page border border-line rounded-xl p-3 text-xs text-ink focus:outline-none focus:border-line-strong h-28"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setRejectionModalItem(null);
                    setRejectionReason('');
                  }}
                  className="px-3 py-2 rounded-lg bg-selected text-ink text-xs font-semibold min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRejectConfirm}
                  disabled={!rejectionReason.trim()}
                  className="px-4 py-2 rounded-lg bg-status-lost-bg hover:bg-status-lost-bg disabled:opacity-50 text-ink text-xs font-bold min-h-[44px]"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

