'use client';

import React from 'react';
import { AppearanceSettings } from '../../../src/features/appearance';
import { CompanyOrMemberFrame } from '../../../src/shell/CompanyOrMemberFrame';

export default function AppearanceSettingsPage() {
  return <CompanyOrMemberFrame>{() => <AppearanceSettings />}</CompanyOrMemberFrame>;
}
