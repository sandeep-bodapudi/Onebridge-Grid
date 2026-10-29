'use client';

import React from 'react';
import { MemberPageShell } from '../../../src/features/profile';
import { NotificationSettingsFeature } from '../../../src/features/notifications';

export default function NotificationSettingsPage() {
  return (
    <MemberPageShell>
      {() => (
        <div className="py-6 px-4">
          <NotificationSettingsFeature />
        </div>
      )}
    </MemberPageShell>
  );
}
