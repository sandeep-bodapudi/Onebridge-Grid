'use client';

import React from 'react';
import { MemberPageShell } from '../../../src/features/profile';
import { AppearanceSettings } from '../../../src/features/appearance';

export default function AppearanceSettingsPage() {
  return (
    <MemberPageShell>
      {() => (
        <div className="py-6 px-4">
          <AppearanceSettings />
        </div>
      )}
    </MemberPageShell>
  );
}
