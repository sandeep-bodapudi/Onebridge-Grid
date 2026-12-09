'use client';

import React from 'react';
import { NotificationSettingsFeature } from '../../../src/features/notifications';
import { CompanyOrMemberFrame } from '../../../src/shell/CompanyOrMemberFrame';

export default function NotificationSettingsPage() {
  return <CompanyOrMemberFrame>{() => <NotificationSettingsFeature />}</CompanyOrMemberFrame>;
}
