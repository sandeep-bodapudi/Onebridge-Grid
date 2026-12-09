'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { NotificationsFeature } from '../../src/features/notifications';
import { CompanyOrMemberFrame } from '../../src/shell/CompanyOrMemberFrame';

export default function NotificationsPage() {
  const router = useRouter();
  return <CompanyOrMemberFrame>{() => <NotificationsFeature onNavigate={(url) => router.push(url)} />}</CompanyOrMemberFrame>;
}
