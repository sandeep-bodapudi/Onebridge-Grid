'use client';

import React, { useState, useEffect } from 'react';
import { OpsGuard } from './ops-guard';
import type { OpsSession } from './types';
import type { StudentVerification } from '@onebridge/api-contracts';
import { opsApi } from './ops-api';

const DEFAULT_OPS_SESSION: OpsSession = {
  personId: 'ops-admin-1',
  name: 'Sandeep Bodapudi',
  email: 'admin@onebridge.in',
  platformRoles: ['ops_reviewer'],
  mfaVerified: true,
};

const INITIAL_STUDENT_QUEUE: StudentVerification[] = [
  {
    id: 'student-app-001',
    personId: 'person-student-1',
    institution: 'Indian Institute of Technology Bombay',
    course: 'B.Tech Computer Science and Engineering',
    expectedGraduationYear: 2027,
    collegeEmail: 'rahul.sharma@iitb.ac.in',
    collegeEmailVerified: true,
    idDocumentUrl: 'https://media.onebridge.com/students/iitb-front.jpg',
    idBackDocumentUrl: 'https://media.onebridge.com/students/iitb-back.jpg',
    needsSeniorReview: false,
    status: 'pending_review',
    annualReverificationDue: '2027-11-24T00:00:00.000Z',
    dpdpConsentRecordedAt: '2026-11-24T10:00:00.000Z',
    dpdpNoticeVersion: '2026-v1',
    createdAt: '2026-11-24T10:00:00.000Z',
    updatedAt: '2026-11-24T10:05:00.000Z',
  },
  {
    id: 'student-app-002',
    personId: 'person-student-2',
    institution: 'Shri Shivaji Rural Polytechnic',
    course: 'Diploma in Mechanical Engineering',
    expectedGraduationYear: 2026,
    collegeEmailVerified: false,
    idDocumentUrl: 'https://media.onebridge.com/students/poly-id.jpg',
    secondProofDocumentUrl: 'https://media.onebridge.com/students/bonafide-letter.pdf',
    needsSeniorReview: true,
    status: 'pending_review',
    annualReverificationDue: '2027-11-24T00:00:00.000Z',
    dpdpConsentRecordedAt: '2026-11-24T09:30:00.000Z',
    dpdpNoticeVersion: '2026-v1',
    createdAt: '2026-11-24T09:30:00.000Z',
    updatedAt: '2026-11-24T09:35:00.000Z',
  },
  {
    id: 'student-app-003',
    studentId: 'OB-S7KQ2MX',
    personId: 'person-student-3',
    institution: 'Delhi University',
    course: 'B.Com Honours',
    expectedGraduationYear: 2026,
    collegeEmail: 'priya.verma@du.ac.in',
    collegeEmailVerified: true,
    needsSeniorReview: false,
    status: 'approved',
    annualReverificationDue: '2027-10-15T00:00:00.000Z',
    dpdpConsentRecordedAt: '2026-10-15T08:00:00.000Z',
    dpdpNoticeVersion: '2026-v1',
    reviewedBy: 'ops-admin-1',
    reviewedAt: '2026-10-15T11:00:00.000Z',
    createdAt: '2026-10-15T08:00:00.000Z',
    updatedAt: '2026-10-15T11:00:00.000Z',
  },
];

export function StudentQueueView({
  session = DEFAULT_OPS_SESSION,
  initialQueue = INITIAL_STUDENT_QUEUE,
}: {
  session?: OpsSession;
  initialQueue?: StudentVerification[];
}) {
  const [queue, setQueue] = useState<StudentVerification[]>(initialQueue);
  const [selectedItem, setSelectedItem] = useState<StudentVerification | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSeniorReviewOnly, setFilterSeniorReviewOnly] = useState<boolean>(false);
  const [rejectionModalItem, setRejectionModalItem] = useState<StudentVerification | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [_isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    opsApi.listStudentQueue(filterStatus)
      .then((data) => {
        if (active && data && data.length > 0) {
          setQueue(data);
        }
      })
      .catch((e) => console.error('[StudentQueueView] Error fetching student queue', e))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterStatus]);

  const filteredQueue = queue.filter((item) => {
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    if (filterSeniorReviewOnly && !item.needsSeniorReview) return false;
    return true;
  });

  const handleApprove = (id: string) => {
    const target = queue.find((s) => s.id === id);
    if (!target) return;

    const mintedId = target.studentId || `OB-S${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    void opsApi.decideStudent(id, 'approved', undefined, session?.personId);

    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'approved',
              studentId: mintedId,
              reviewedBy: session?.personId || 'ops_reviewer',
              reviewedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    setFeedback(`Approved student verification for ${target.institution}. Issued Student ID: ${mintedId}`);
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const handleRejectConfirm = () => {
    if (!rejectionModalItem || !rejectionReason.trim()) return;

    void opsApi.decideStudent(rejectionModalItem.id, 'rejected', rejectionReason.trim(), session?.personId);

    setQueue((prev) =>
      prev.map((item) =>
        item.id === rejectionModalItem.id
          ? {
              ...item,
              status: 'rejected',
              rejectionReason: rejectionReason.trim(),
              reviewedBy: session?.personId || 'ops_reviewer',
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
    <OpsGuard session={session} requiredRole="ops_reviewer">
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#f2efe9] tracking-tight">Student Verification Queue</h1>
            <p className="text-xs text-[#a39fa2] mt-1">
              F27 Student Plan: Review college credentials, audit secondary proofs for institutions lacking official domains, and issue student identity.
            </p>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs flex items-center justify-between">
            <span>{feedback}</span>
            <button
              onClick={() => setFeedback(null)}
              className="text-emerald-400 hover:text-emerald-200 text-sm font-bold min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Dismiss feedback"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2d2b2d] pb-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="student-status-filter" className="sr-only">Filter by status</label>
            <select
              id="student-status-filter"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-[#1f1d1f] border border-[#3e3c3e] text-[#f2efe9] rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#f37021] min-h-[44px]"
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
                  ? 'bg-amber-950/80 text-amber-300 border-amber-500/50'
                  : 'bg-[#1f1d1f] text-[#a39fa2] border-[#3e3c3e] hover:text-[#f2efe9]'
              }`}
            >
              <span>⚠️</span>
              <span>Senior Review Only</span>
            </button>
          </div>

          <div className="text-[#a39fa2] text-xs">
            Showing <span className="text-[#f2efe9] font-bold">{filteredQueue.length}</span> applications
          </div>
        </div>

        {/* Table */}
        <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#d6d2d5]">
              <thead className="bg-[#131213] text-[#736f73] uppercase tracking-wider font-semibold border-b border-[#2d2b2d]">
                <tr>
                  <th className="py-3 px-4">Institution & Course</th>
                  <th className="py-3 px-4">Verification Route</th>
                  <th className="py-3 px-4">Graduation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2b2d]">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-[#201e20] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#f2efe9]">
                      <div>{item.institution}</div>
                      <div className="text-[11px] text-[#736f73] font-normal">{item.course}</div>
                      {item.studentId && (
                        <div className="text-[10px] font-mono text-[#f37021] mt-0.5 font-bold">
                          ID: {item.studentId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {item.collegeEmailVerified ? (
                        <div className="text-emerald-400 font-mono text-[11px] flex items-center gap-1">
                          <span>✓</span>
                          <span>{item.collegeEmail}</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="text-amber-400 font-medium text-[11px]">No official email domain</div>
                          {item.needsSeniorReview && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-950/80 text-amber-300 border border-amber-600/40">
                              SENIOR REVIEW REQUIRED
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono">{item.expectedGraduationYear}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          item.status === 'approved'
                            ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/30'
                            : item.status === 'rejected'
                            ? 'bg-rose-950/70 text-rose-400 border border-rose-500/30'
                            : 'bg-amber-950/70 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedItem(item)}
                        className="px-3 py-2 rounded-lg bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30] font-semibold min-h-[44px]"
                      >
                        Review
                      </button>
                      {item.status === 'pending_review' && (
                        <>
                          <button
                            onClick={() => handleApprove(item.id)}
                            className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold min-h-[44px]"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectionModalItem(item)}
                            className="px-3 py-2 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-300 font-semibold min-h-[44px]"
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
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#f2efe9]">Student Application Inspection</h2>
                  <p className="text-xs text-[#a39fa2] mt-0.5">{selectedItem.institution} • {selectedItem.course}</p>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="text-[#a39fa2] hover:text-[#f2efe9] text-base p-2 min-h-[44px] min-w-[44px]"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-[#131213] p-4 rounded-xl border border-[#2d2b2d]">
                  <div>
                    <span className="text-[#736f73] block">Person ID</span>
                    <span className="text-[#f2efe9] font-mono">{selectedItem.personId}</span>
                  </div>
                  <div>
                    <span className="text-[#736f73] block">Expected Graduation</span>
                    <span className="text-[#f2efe9] font-mono">{selectedItem.expectedGraduationYear}</span>
                  </div>
                  <div>
                    <span className="text-[#736f73] block">College Email</span>
                    <span className="text-[#f2efe9] font-mono">
                      {selectedItem.collegeEmail || 'None (Fallback Proof)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#736f73] block">DPDP Consent</span>
                    <span className="text-emerald-400 font-mono">Recorded (Version: {selectedItem.dpdpNoticeVersion})</span>
                  </div>
                </div>

                {selectedItem.needsSeniorReview && (
                  <div className="p-3 bg-amber-950/50 border border-amber-500/40 rounded-xl text-amber-300">
                    <span className="font-bold block mb-0.5">⚠️ Senior Review Required</span>
                    <span>This applicant belongs to an institution without an official college email domain. Verify second proof (bonafide certificate or fee receipt) before approval.</span>
                  </div>
                )}

                {/* Document Previews */}
                <div className="space-y-2">
                  <h3 className="font-bold text-[#f2efe9]">Attached Documents</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedItem.idDocumentUrl && (
                      <div className="p-3 bg-[#131213] border border-[#2d2b2d] rounded-xl space-y-1">
                        <span className="text-[#736f73] font-semibold block">Front ID Document</span>
                        <a
                          href={selectedItem.idDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#f37021] hover:underline font-mono text-[11px] break-all block min-h-[44px] flex items-center"
                        >
                          View ID Front ↗
                        </a>
                      </div>
                    )}
                    {selectedItem.idBackDocumentUrl && (
                      <div className="p-3 bg-[#131213] border border-[#2d2b2d] rounded-xl space-y-1">
                        <span className="text-[#736f73] font-semibold block">Back ID Document</span>
                        <a
                          href={selectedItem.idBackDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#f37021] hover:underline font-mono text-[11px] break-all block min-h-[44px] flex items-center"
                        >
                          View ID Back ↗
                        </a>
                      </div>
                    )}
                    {selectedItem.secondProofDocumentUrl && (
                      <div className="p-3 bg-[#131213] border border-amber-500/30 rounded-xl space-y-1 md:col-span-2">
                        <span className="text-amber-400 font-semibold block">Fallback Secondary Proof (Bonafide / Receipt)</span>
                        <a
                          href={selectedItem.secondProofDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#f37021] hover:underline font-mono text-[11px] break-all block min-h-[44px] flex items-center"
                        >
                          View Secondary Document ↗
                        </a>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-[#736f73] italic">
                    DPDP Compliance: Document links are strictly scrubbed 30 days after decision.
                  </p>
                </div>
              </div>

              {selectedItem.status === 'pending_review' && (
                <div className="flex justify-end gap-3 pt-4 border-t border-[#2d2b2d]">
                  <button
                    onClick={() => setRejectionModalItem(selectedItem)}
                    className="px-4 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-300 font-semibold min-h-[44px]"
                  >
                    Reject Application
                  </button>
                  <button
                    onClick={() => handleApprove(selectedItem.id)}
                    className="px-4 py-2 rounded-xl bg-[#f37021] hover:bg-[#d96017] text-[#131213] font-bold min-h-[44px]"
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
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#1a191a] border border-[#2d2b2d] rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-rose-400">Reject Student Application</h2>
              <p className="text-xs text-[#a39fa2]">
                Provide an explicit audit reason for rejecting {rejectionModalItem.institution}. This will be communicated to the applicant.
              </p>

              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason (e.g. Expired ID card, blurred name, illegible bonafide letter)"
                className="w-full bg-[#131213] border border-[#2d2b2d] rounded-xl p-3 text-xs text-[#f2efe9] focus:outline-none focus:border-rose-500 h-28"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setRejectionModalItem(null);
                    setRejectionReason('');
                  }}
                  className="px-3 py-2 rounded-lg bg-[#252325] text-[#d6d2d5] text-xs font-semibold min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRejectConfirm}
                  disabled={!rejectionReason.trim()}
                  className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-bold min-h-[44px]"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </OpsGuard>
  );
}

