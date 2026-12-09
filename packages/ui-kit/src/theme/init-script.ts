/** What the person picked. "device" follows the phone or computer setting. */
export type ThemeChoice = 'light' | 'dark' | 'device';
export type ResolvedTheme = 'light' | 'dark';

/** A quick copy of the choice, so the page can paint in the right look before anything loads. The account is the source of truth. */
export const THEME_STORAGE_KEY = 'ob-theme';

/**
 * Runs in <head> before the page paints, so there is no flash of the wrong look.
 * Put it in each app's layout: <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
 */
export const THEME_INIT_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_STORAGE_KEY}');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var t=c==='light'||c==='dark'?c:(d?'dark':'light');var e=document.documentElement;e.setAttribute('data-theme',t);e.classList.toggle('dark',t==='dark');e.style.colorScheme=t;}catch(_){}})();`;

