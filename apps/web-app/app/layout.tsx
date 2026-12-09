import React from 'react';
import '@onebridge/ui-kit/src/styles/tokens.css';
import { fontManrope, fontNoto } from './fonts';
import { THEME_INIT_SCRIPT } from '@onebridge/ui-kit/src/theme/init-script';
import { ThemeProvider } from '@onebridge/ui-kit/src/theme/ThemeProvider';
import { SupportViewBanner } from '../src/features/support-access/SupportViewBanner';
import { AccountTheme } from '../src/theme/AccountTheme';

export const metadata = {
  title: 'OneBridge Grid',
  description: 'Company-owned digital business cards',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Light is the default. The script sets the look before the page paints; the provider keeps it in step.
    <html lang="en" className={`${fontManrope.variable} ${fontNoto.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-page text-ink font-body antialiased">
        <ThemeProvider>
          <AccountTheme />
          <SupportViewBanner />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
