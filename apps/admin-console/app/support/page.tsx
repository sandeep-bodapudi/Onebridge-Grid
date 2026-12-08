'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import { opsApi } from '../../src/ops-api';
import { useOpsList, errorText } from '../../src/use-ops-data';
import { LoadError } from '../../src/LoadError';
import type { SupportRequestItem } from '../../src/types';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

const statusOf = (r: SupportRequestItem) =>
  r.session ? (r.session.active ? 'Session running' : 'Session over') : { pending: 'Waiting for the company', approved: 'Approved', declined: 'Declined', used: 'Used' }[r.status];

function SupportBody() {
  const { items, error, reload } = useOpsList(opsApi.listSupportRequests);
  const [tenantId, setTenantId] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [viewLink, setViewLink] = useState<string | null>(null);

  const act = async (work: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await work();
      reload();
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  const field = 'min-h-[44px] rounded-lg border border-[#3e3c3e] bg-[#171617] px-3 text-sm';
  const button = 'min-h-[44px] rounded-lg border border-[#3e3c3e] px-4 text-sm font-semibold';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Support access</h1>
        <p className="mt-1 text-sm text-[#a39fa2]">
          Ask a company to let you view its account. Its owner or admin must allow it. You get 30 minutes, view only.
        </p>
      </div>

      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            await opsApi.requestSupportAccess(tenantId.trim(), reason.trim());
            setReason('');
          });
        }}
      >
        <input aria-label="Company ID" placeholder="Company ID" required className={field} value={tenantId} onChange={(e) => setTenantId(e.target.value)} />
        <input aria-label="Reason" placeholder="Reason (the company sees this)" required className={`${field} min-w-[18rem] flex-1`} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" className="min-h-[44px] rounded-lg bg-[#f37021] px-4 text-sm font-semibold text-[#131213]">
          Ask for access
        </button>
      </form>

      {problem ? <p role="alert" className="text-sm text-red-300">{problem}</p> : null}
      {viewLink ? (
        <p className="rounded-xl border border-amber-700 p-4 text-sm">
          <a className="font-semibold underline" href={viewLink} target="_blank" rel="noreferrer" onClick={() => setViewLink(null)}>
            Open the customer view
          </a>
        </p>
      ) : null}
      <LoadError message={error} onRetry={reload} />

      <ul className="space-y-3">
        {items.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2d2b2d] bg-[#1a181a] p-4 text-sm">
            <div>
              <p className="font-semibold">{statusOf(request)}</p>
              <p className="text-[#a39fa2]">Company {request.tenantId}</p>
              <p className="text-[#a39fa2]">{request.reason}</p>
            </div>
            {request.status === 'approved' ? (
              <button
                type="button"
                className={button}
                onClick={() =>
                  void act(async () => {
                    const { accessToken } = await opsApi.startSupportSession(request.id);
                    setViewLink(`${APP_URL}/support-view#token=${accessToken}`);
                  })
                }
              >
                Start session
              </button>
            ) : request.session?.active ? (
              <button type="button" className={button} onClick={() => void act(() => opsApi.endSupportSession(request.session!.id))}>
                End session
              </button>
            ) : null}
          </li>
        ))}
        {!error && items.length === 0 ? <li className="text-sm text-[#a39fa2]">No support requests yet.</li> : null}
      </ul>
    </div>
  );
}

export default function SupportPage() {
  return (
    <OpsGuard requiredRole="support">
      <SupportBody />
    </OpsGuard>
  );
}
