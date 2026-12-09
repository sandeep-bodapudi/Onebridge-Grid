import React from 'react';
import { AdminFrame } from '../../src/shell/AdminFrame';

/** The company area: one menu and one frame for Home, People and cards, Leads, Company website and Settings. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminFrame>{children}</AdminFrame>;
}
