'use client';

import React, { useState } from 'react';
import { SegmentedControl } from '@onebridge/ui-kit';
import { useTheme, type ThemeChoice } from '@onebridge/ui-kit/src/theme/ThemeProvider';
import { apiClient } from '../../api-client';

const OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'device', label: 'Same as my device' },
];

export function AppearanceSettings() {
  const { choice, setChoice } = useTheme();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const choose = async (value: string) => {
    const next = value as ThemeChoice;
    const before = choice;
    setChoice(next);
    setMessage(null);
    try {
      await apiClient.setThemePreference(next);
      setMessage({ ok: true, text: 'Saved. It also applies when you sign in on another device.' });
    } catch (err) {
      setChoice(before);
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Could not save your choice. Try again.' });
    }
  };

  return (
    <section className="max-w-xl">
      <h1 className="text-2xl font-bold tracking-tight">Appearance</h1>
      <p className="mt-1 text-sm text-muted">Choose how OneBridge looks for you. Your choice is saved with your account.</p>
      <div className="mt-5">
        <SegmentedControl name="Appearance" options={OPTIONS} value={choice} onChange={(value) => void choose(value)} />
      </div>
      {message ? (
        <p role={message.ok ? 'status' : 'alert'} className={`mt-3 text-sm ${message.ok ? 'text-muted' : 'text-error'}`}>
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
