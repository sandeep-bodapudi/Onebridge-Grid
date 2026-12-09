'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { THEME_STORAGE_KEY, type ThemeChoice, type ResolvedTheme } from './init-script';

export type { ThemeChoice, ResolvedTheme };

export function resolveTheme(choice: ThemeChoice, deviceIsDark: boolean): ResolvedTheme {
  if (choice === 'light' || choice === 'dark') return choice;
  return deviceIsDark ? 'dark' : 'light';
}

function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

function storedChoice(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'device';
  } catch {
    return 'device';
  }
}

interface ThemeContextValue {
  choice: ThemeChoice;
  resolved: ResolvedTheme;
  /** Applies the choice at once. Saving it to the account is the caller's job. */
  setChoice: (choice: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ choice: 'device', resolved: 'light', setChoice: () => undefined });

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

/** Applies the person's look (light, dark or the device's) to the whole page and keeps it in step with the device. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Read on the first client render, so the look the page already has is never undone for a moment.
  const [choice, setChoiceState] = useState<ThemeChoice>(() => (typeof window === 'undefined' ? 'device' : storedChoice()));
  const [deviceIsDark, setDeviceIsDark] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setDeviceIsDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const resolved = resolveTheme(choice, deviceIsDark);

  useEffect(() => {
    applyTheme(resolved);
  }, [resolved]);

  const setChoice = useCallback((next: ThemeChoice) => {
    setChoiceState(next);
    try {
      if (next === 'device') window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private browsing: the choice still applies until the page closes.
    }
  }, []);

  const value = useMemo(() => ({ choice, resolved, setChoice }), [choice, resolved, setChoice]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
