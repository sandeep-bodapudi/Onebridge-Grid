'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { identityPost, setOpsToken } from '../../src/ops-auth';

type Step =
  | { name: 'password' }
  | { name: 'email-code'; ticket: string; maskedEmail?: string }
  | { name: 'two-factor'; mfaTicket: string; secret?: string };

interface SignInReply {
  status?: string;
  accessToken?: string;
  mfaTicket?: string;
  ticket?: string;
  maskedEmail?: string;
}

export default function OpsLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: 'password' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = async (reply: SignInReply) => {
    setCode('');
    if (reply.accessToken) {
      setOpsToken(reply.accessToken);
      router.replace('/tenants');
    } else if (reply.mfaTicket) {
      // A staff account without two-factor sets it up before it can sign in.
      const secret =
        reply.status === 'mfa_setup_required'
          ? (await identityPost<{ secret: string }>('/auth/mfa/setup', { mfaTicket: reply.mfaTicket })).secret
          : undefined;
      setStep({ name: 'two-factor', mfaTicket: reply.mfaTicket, secret });
    } else if (reply.ticket) {
      setStep({ name: 'email-code', ticket: reply.ticket, maskedEmail: reply.maskedEmail });
    } else {
      setError('Could not sign in. Try again.');
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (step.name === 'password') await next(await identityPost<SignInReply>('/auth/login', { email, password }));
      else if (step.name === 'email-code') await next(await identityPost<SignInReply>('/auth/login/verify', { ticket: step.ticket, code }));
      else await next(await identityPost<SignInReply>('/auth/mfa/verify', { mfaTicket: step.mfaTicket, code }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const field = 'mt-1 w-full min-h-[44px] rounded-lg border border-line-strong bg-surface px-3 text-sm';

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line-strong bg-surface p-6">
        <h1 className="text-xl font-bold">OneBridge staff sign-in</h1>
        {step.name === 'password' ? (
          <>
            <label className="block text-sm">
              Work email
              <input className={field} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block text-sm">
              Password
              <input className={field} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          </>
        ) : (
          <>
            {step.name === 'email-code' ? <p className="text-sm">Enter the code we emailed to {step.maskedEmail ?? 'you'}.</p> : null}
            {step.name === 'two-factor' && step.secret ? (
              <p className="text-sm">
                Add this key to your authenticator app, then enter its code: <code className="break-all">{step.secret}</code>
              </p>
            ) : null}
            <label className="block text-sm">
              {step.name === 'two-factor' ? 'Authenticator code' : 'Email code'}
              <input className={field} inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.trim())} />
            </label>
          </>
        )}
        {error ? <p role="alert" className="text-sm text-status-lost-text">{error}</p> : null}
        <button type="submit" disabled={busy} className="min-h-[44px] w-full rounded-lg bg-action text-sm font-semibold text-on-action disabled:opacity-60">
          {busy ? 'Checking…' : step.name === 'password' ? 'Continue' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
