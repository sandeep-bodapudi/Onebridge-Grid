'use client';

import { useCallback, useEffect, useState } from 'react';
import { LOAD_FAILED } from './ops-api';

export const errorText = (err: unknown) => (err instanceof Error ? err.message : LOAD_FAILED);

/** A list from the API, with its error. On failure the list is empty, never a stand-in. */
export function useOpsList<T>(load: () => Promise<T[]>, deps: unknown[] = []) {
  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((data) => active && setItems(data ?? []))
      .catch((err) => {
        if (!active) return;
        setItems([]);
        setError(errorText(err));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // `load` is a fresh function on every render; `deps` says when its result would differ.
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { items, setItems, error, loading, reload };
}
