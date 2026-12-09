import React from 'react';
import { AdminFrame } from '../../src/shell/AdminFrame';

/** Old dashboard links (#cards, /dashboard/nfc ...) keep working inside the same company frame. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <AdminFrame>{children}</AdminFrame>;
}
