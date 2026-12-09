// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@onebridge/ui-kit/src/theme/ThemeProvider';
import { AppearanceSettings } from './AppearanceSettings';
import { apiClient } from '../../api-client';

beforeEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});

describe('Settings: Appearance', () => {
  it('applies the choice at once and saves it with the account', async () => {
    const save = vi.spyOn(apiClient, 'setThemePreference').mockResolvedValue(undefined);
    render(<ThemeProvider><AppearanceSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(save).toHaveBeenCalledWith('dark');
    expect(await screen.findByText(/Saved/)).toBeTruthy();
  });

  it('goes back to the earlier look and says so when saving fails', async () => {
    vi.spyOn(apiClient, 'setThemePreference').mockRejectedValue(new Error('Could not save your choice. Try again.'));
    render(<ThemeProvider><AppearanceSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('light'));
  });
});
