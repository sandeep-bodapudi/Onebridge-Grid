'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from '@onebridge/ui-kit/src/theme/ThemeProvider';
import { apiClient } from '../api-client';

/**
 * Once someone is signed in, the look saved with their account replaces the one remembered on
 * this device, so a choice made on the phone also applies on the computer. Sign-in can finish at
 * any moment (on this page or after a reload), so this waits for it, for a minute at most.
 */
export function AccountTheme() {
  const { setChoice } = useTheme();
  const done = useRef(false);

  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      if (done.current || ++tries > 60) return clearInterval(timer);
      if (!apiClient.getAccessToken()) return;
      done.current = true;
      apiClient
        .getMe()
        .then((me) => {
          const theme = (me as { person?: { theme?: string } }).person?.theme;
          if (theme === 'light' || theme === 'dark' || theme === 'device') setChoice(theme);
        })
        .catch(() => {
          done.current = false;
        });
    }, 1000);
    return () => clearInterval(timer);
  }, [setChoice]);

  return null;
}
