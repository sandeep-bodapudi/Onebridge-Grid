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
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="bg-[#1f1d1f] border border-[#333133] rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-[#2a282a] border border-[#3e3c3e] flex items-center justify-center mx-auto text-[#f37021] text-xl font-bold">
            🔒
          </div>
          <h1 className="text-xl font-bold">Operations Sign In Required</h1>
          <p className="text-sm text-[#a39fa2]">
            Please sign in with your internal OneBridge operations credentials to access the console.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-semibold text-sm hover:bg-[#ff7d2e] transition-colors"
          >
            Sign In to OneBridge
          </Link>
        </div>
      </div>
    );
  }

  // 1. Must have at least one valid platform role
  if (!session.platformRoles || session.platformRoles.length === 0) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="bg-[#1f1d1f] border border-red-900/50 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-950/60 border border-red-800 flex items-center justify-center mx-auto text-red-400 text-xl font-bold">
            🚫
          </div>
          <h1 className="text-xl font-bold text-red-300">403 Access Denied</h1>
          <p className="text-sm text-[#a39fa2]">
            Your account does not possess operations privileges. Access to the ops console is restricted to designated personnel (ops_reviewer, fulfilment, support, super_admin).
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 rounded-xl border border-[#3e3c3e] text-sm text-[#f2efe9] hover:bg-[#2b292b] transition-colors"
          >
            Return to Homepage
          </a>
        </div>
      </div>
    );
  }

  // 2. Mandatory MFA: Every platform role must have completed TOTP MFA
  if (!session.mfaVerified) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="bg-[#1f1d1f] border border-amber-800/60 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-amber-950/60 border border-amber-700 flex items-center justify-center mx-auto text-amber-400 text-xl font-bold">
            🛡️
          </div>
          <h1 className="text-xl font-bold text-amber-300">MFA Verification Required</h1>
          <p className="text-sm text-[#a39fa2]">
            Mandatory security policy: All operations roles require completed TOTP multi-factor authentication before viewing console records or audit logs.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-semibold text-sm hover:bg-[#ff7d2e] transition-colors"
          >
            Complete MFA Challenge
          </Link>
        </div>
      </div>
    );
  }

  // 3. Specific role requirement check if specified
  if (requiredRole && !session.platformRoles.includes(requiredRole) && !session.platformRoles.includes('super_admin')) {
    return (
      <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex items-center justify-center p-4">
        <div className="bg-[#1f1d1f] border border-red-900/50 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <h1 className="text-xl font-bold text-red-300">Insufficient Operations Role</h1>
          <p className="text-sm text-[#a39fa2]">
            This section requires the <code className="text-[#f37021] font-mono">{requiredRole}</code> role. Your current roles: {session.platformRoles.join(', ')}.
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
