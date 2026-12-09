'use client';

import React from 'react';
import { PrivacySettingsApp } from '../../../src/features/privacy/PrivacySettingsApp';
import { CompanyOrMemberFrame } from '../../../src/shell/CompanyOrMemberFrame';

export default function PrivacySettingsPage() {
  return <CompanyOrMemberFrame>{() => <PrivacySettingsApp />}</CompanyOrMemberFrame>;
}
