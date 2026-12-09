'use client';

import React, { createContext, useContext } from 'react';
import type { PlatformRole } from '@onebridge/shared';
import type { OpsSession } from './types';
import { OpsShell } from './OpsShell';
import { useOpsSession } from './ops-auth';
import Link from 'next/link';

interface OpsContextType {
  session: OpsSession | null;
  hasRole: (role: PlatformRole) => boolean;
}

const OpsContext = createContext<OpsContextType>({
  session: null,
  hasRole: () => false,
});

export const useOps = () => useContext(OpsContext);

export interface OpsGuardProps {
  session?: OpsSession | null;
  requiredRole?: PlatformRole;
  children: React.ReactNode;
}

export const OpsGuard: React.FC<OpsGuardProps> = ({
  session: given,
  requiredRole,
  children,
}) => {
  const signedIn = useOpsSession();
  const session = given === undefined ? signedIn : given;

  if (session === undefined) {
    return (
      <p role="status" className="p-8 text-center text-sm">
        Checking your sign-in…
      </p>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-page text-ink flex items-center justify-center p-4">
        <div className="bg-surface border border-line-strong rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-selected border border-line-strong flex items-center justify-center mx-auto text-ink text-xl font-bold">
            <span aria-hidden="true">i</span>
          </div>
          <h1 className="text-xl font-bold">Sign in to the ops console</h1>
          <p className="text-sm text-muted">
            Use your OneBridge staff account to open the console.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-action text-on-action font-semibold text-sm hover:bg-action-hover transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // 1. Must have at least one valid platform role
  if (!session.platformRoles || session.platformRoles.length === 0) {
    return (
      <div className="min-h-screen bg-page text-ink flex items-center justify-center p-4">
        <div className="bg-surface border border-line-strong rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-status-lost-bg border border-line-strong flex items-center justify-center mx-auto text-status-lost-text text-xl font-bold">
            <span aria-hidden="true">!</span>
          </div>
          <h1 className="text-xl font-bold text-status-lost-text">You do not have access</h1>
          <p className="text-sm text-muted">
            Your account has no ops role. Ask a super admin to give you one: ops_reviewer, fulfilment, support or super_admin.
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 rounded-xl border border-line-strong text-sm text-ink hover:bg-selected transition-colors"
          >
            Back to home
          </a>
        </div>
      </div>
    );
  }

  // 2. Mandatory MFA: Every platform role must have completed TOTP MFA
  if (!session.mfaVerified) {
    return (
      <div className="min-h-screen bg-page text-ink flex items-center justify-center p-4">
        <div className="bg-surface border border-line-strong rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-status-lost-bg border border-line-strong flex items-center justify-center mx-auto text-status-lost-text text-xl font-bold">
            <span aria-hidden="true">!</span>
          </div>
          <h1 className="text-xl font-bold text-status-lost-text">Finish your second step</h1>
          <p className="text-sm text-muted">
            Every ops role needs the second sign-in step (authenticator code) before it can see company records.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-action text-on-action font-semibold text-sm hover:bg-action-hover transition-colors"
          >
            Enter your code
          </Link>
        </div>
      </div>
    );
  }

  // 3. Specific role requirement check if specified
  if (requiredRole && !session.platformRoles.includes(requiredRole) && !session.platformRoles.includes('super_admin')) {
    return (
      <div className="min-h-screen bg-page text-ink flex items-center justify-center p-4">
        <div className="bg-surface border border-line-strong rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <h1 className="text-xl font-bold text-status-lost-text">This section needs another role</h1>
          <p className="text-sm text-muted">
            This section needs the <code className="text-ink font-mono">{requiredRole}</code> role. Your current roles: {session.platformRoles.join(', ')}.
          </p>
        </div>
      </div>
    );
  }

  const hasRole = (role: PlatformRole) =>
    session.platformRoles.includes(role) || session.platformRoles.includes('super_admin');

  return (
    <OpsContext.Provider value={{ session, hasRole }}>
      <OpsShell session={session}>{children}</OpsShell>
    </OpsContext.Provider>
  );
};
