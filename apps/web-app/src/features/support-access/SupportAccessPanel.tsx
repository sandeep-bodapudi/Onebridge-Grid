'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, type SupportRequestItem } from '../../api-client';

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Shows a company owner or admin that OneBridge support is asking, or looking. Otherwise nothing. */
export function SupportAccessPanel({ tenantId }: { tenantId: string }) {
  const [items, setItems] = useState<SupportRequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiClient
      .listSupportRequests(tenantId)
      .then(setItems)
      .catch(() => setItems([]));
  }, [tenantId]);

  useEffect(load, [load]);

  const answer = (id: string, choice: 'approve' | 'withdraw') => {
    setError(null);
    apiClient
      .answerSupportRequest(tenantId, id, choice)
      .then(load)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save your answer. Try again.'));
  };

  const open = items.filter((r) => r.status === 'pending' || r.status === 'approved' || r.session?.active);
  if (open.length === 0) return null;

  const primary = 'inline-flex min-h-[44px] items-center rounded-lg bg-[#f37021] px-4 text-sm font-semibold text-[#131213]';
  const secondary = 'inline-flex min-h-[44px] items-center rounded-lg border border-current px-4 text-sm font-semibold';

  return (
    <section aria-label="OneBridge support access" className="mb-6 rounded-xl border border-amber-600 p-4">
      <h2 className="text-base font-bold">OneBridge support</h2>
      {error ? <p role="alert" className="mt-2 text-sm">{error}</p> : null}
      <ul className="mt-2 space-y-4">
        {open.map((request) => (
          <li key={request.id} className="text-sm">
            <p>
              {request.session?.active
                ? `Support is viewing your account until ${time(request.session.expiresAt)}.`
                : request.status === 'approved'
                  ? 'You allowed support to view your account. They have not opened it yet.'
                  : 'Support is asking to view your account.'}
            </p>
            <p className="mt-1">Reason: {request.reason}</p>
            {request.status === 'pending' ? (
              <p className="mt-1">If you allow it, they see what you see for 30 minutes. They cannot change anything or read your chats.</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-3">
              {request.status === 'pending' ? (
                <button type="button" className={primary} onClick={() => answer(request.id, 'approve')}>
                  Allow
                </button>
              ) : null}
              <button type="button" className={secondary} onClick={() => answer(request.id, 'withdraw')}>
                {request.session?.active ? 'End now' : request.status === 'approved' ? 'Take back' : 'Decline'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
